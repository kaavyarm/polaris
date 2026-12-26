import type { IndexedAnswers } from "../logic/domainAssessmentEngine";
import type {
  AssessmentResult,
  Child,
  Dashboard,
  InteractionState,
  JournalEntry,
  JournalSuggestion,
  MagicLinkResponse,
  NewJournalEntry,
  Pattern,
  QuestionResponse,
  ResourceInteraction,
  TaskAccepted,
  TaskStatus,
  TokenResponse,
} from "../types/api";
import type { Domain } from "../types/domain";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const TOKEN_KEY = "polaris_access_token";
const REFRESH_KEY = "polaris_refresh_token";

export const tokenStore = {
  getAccess: () => localStorage.getItem(TOKEN_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: (access: string, refresh: string) => {
    localStorage.setItem(TOKEN_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
  isLoggedIn: () => Boolean(localStorage.getItem(TOKEN_KEY)),
};

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: string;
}

async function request<T>(endpoint: string, options: RequestOptions = {}, retry = true): Promise<T> {
  const accessToken = tokenStore.getAccess();
  const headers = {
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };

  const res = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

  if (res.status === 401 && retry) {
    const refreshed = await _tryRefresh();
    if (refreshed) return request<T>(endpoint, options, false);
    tokenStore.clear();
    throw new ApiError(401, "Session expired");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.detail ?? "Request failed");
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

async function _tryRefresh(): Promise<boolean> {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as TokenResponse;
    tokenStore.set(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ── Auth ────────────────────────────────────────────────────────────────────

export async function requestMagicLink(email: string) {
  return request<MagicLinkResponse>("/auth/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function verifyMagicLink(token: string) {
  const data = await request<TokenResponse>(`/auth/verify?token=${encodeURIComponent(token)}`, {
    method: "POST",
  });
  tokenStore.set(data.access_token, data.refresh_token);
  return data;
}

export async function logout() {
  const refresh = tokenStore.getRefresh();
  if (refresh) {
    await request<void>("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
    }).catch(() => {});
  }
  tokenStore.clear();
}

export async function deleteAccount() {
  return request<void>("/auth/account", { method: "DELETE" });
}

// ── Children ─────────────────────────────────────────────────────────────────

export async function createChild(name: string, dateOfBirth: string | null = null) {
  return request<Child>("/children", {
    method: "POST",
    body: JSON.stringify({ name, date_of_birth: dateOfBirth }),
  });
}

export async function listChildren() {
  return request<Child[]>("/children");
}

export async function getChild(childId: string) {
  return request<Child>(`/children/${childId}`);
}

// ── Assessments ───────────────────────────────────────────────────────────────

export async function startAssessment(childId: string) {
  return request<AssessmentResult>("/assessments", {
    method: "POST",
    body: JSON.stringify({ child_id: childId }),
  });
}

export async function submitResponses(assessmentId: string, responses: QuestionResponse[]) {
  return request<unknown>(`/assessments/${assessmentId}/responses`, {
    method: "POST",
    body: JSON.stringify({ responses }),
  });
}

export async function completeAssessment(assessmentId: string, mainConcern?: string) {
  const params = mainConcern ? `?main_concern=${encodeURIComponent(mainConcern)}` : "";
  return request<TaskAccepted>(`/assessments/${assessmentId}/complete${params}`, { method: "POST" });
}

export async function getTaskStatus(assessmentId: string) {
  return request<TaskStatus>(`/assessments/${assessmentId}/task-status`);
}

export async function completeDomainAssessment(
  assessmentId: string,
  domain: Domain,
  indexedAnswers: IndexedAnswers,
  mainConcern?: string
) {
  const params = new URLSearchParams({ domain });
  if (mainConcern) params.set("main_concern", mainConcern);
  return request<AssessmentResult>(`/assessments/${assessmentId}/complete-domain?${params}`, {
    method: "POST",
    body: JSON.stringify(indexedAnswers),
  });
}

// ── Recommendations ───────────────────────────────────────────────────────────

export async function getChildRecommendations(childId: string) {
  return request<unknown>(`/recommendations/children/${childId}`);
}

// ── Interactions ──────────────────────────────────────────────────────────────

export async function setInteraction(childId: string, resourceId: string, state: InteractionState) {
  return request<ResourceInteraction>(`/children/${childId}/resources/${encodeURIComponent(resourceId)}/interaction`, {
    method: "PUT",
    body: JSON.stringify({ state }),
  });
}

export async function listInteractions(childId: string) {
  return request<{ interactions: ResourceInteraction[] }>(`/children/${childId}/resource-interactions`);
}

// ── Journal ───────────────────────────────────────────────────────────────────

export async function createJournalEntry(childId: string, entry: NewJournalEntry) {
  return request<JournalEntry>(`/children/${childId}/journal`, {
    method: "POST",
    body: JSON.stringify(entry),
  });
}

/** Sends only the text, never the child's name or profile. Nothing is saved. */
export async function suggestJournalDetails(text: string) {
  return request<JournalSuggestion>("/journal/suggest", { method: "POST", body: JSON.stringify({ text }) });
}

export async function listJournalEntries(childId: string) {
  return request<{ entries: JournalEntry[] }>(`/children/${childId}/journal`);
}

export async function deleteJournalEntry(childId: string, entryId: string) {
  return request<void>(`/children/${childId}/journal/${entryId}`, { method: "DELETE" });
}

export async function listPatterns(childId: string) {
  return request<{ patterns: Pattern[] }>(`/children/${childId}/patterns`);
}

// ── Progress ──────────────────────────────────────────────────────────────────

export async function getProgress(childId: string) {
  return request<unknown>(`/children/${childId}/progress`);
}

export async function getDashboard(childId: string) {
  return request<Dashboard>(`/children/${childId}/dashboard`);
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";
