const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const TOKEN_KEY = "polaris_access_token";
const REFRESH_KEY = "polaris_refresh_token";

export const tokenStore = {
  getAccess: () => localStorage.getItem(TOKEN_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: (access, refresh) => {
    localStorage.setItem(TOKEN_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
  isLoggedIn: () => Boolean(localStorage.getItem(TOKEN_KEY)),
};

async function request(endpoint, options = {}, retry = true) {
  const accessToken = tokenStore.getAccess();
  const headers = {
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

  if (res.status === 401 && retry) {
    const refreshed = await _tryRefresh();
    if (refreshed) return request(endpoint, options, false);
    tokenStore.clear();
    throw new ApiError(401, "Session expired");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.detail ?? "Request failed");
  }

  if (res.status === 204) return null;
  return res.json();
}

async function _tryRefresh() {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    tokenStore.set(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ── Auth ────────────────────────────────────────────────────────────────────

export async function requestMagicLink(email) {
  return request("/auth/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function verifyMagicLink(token) {
  const data = await request(`/auth/verify?token=${encodeURIComponent(token)}`, {
    method: "POST",
  });
  tokenStore.set(data.access_token, data.refresh_token);
  return data;
}

export async function logout() {
  const refresh = tokenStore.getRefresh();
  if (refresh) {
    await request("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
    }).catch(() => {});
  }
  tokenStore.clear();
}

export async function deleteAccount() {
  return request("/auth/account", { method: "DELETE" });
}

// ── Children ─────────────────────────────────────────────────────────────────

export async function createChild(name, dateOfBirth = null) {
  return request("/children", {
    method: "POST",
    body: JSON.stringify({ name, date_of_birth: dateOfBirth }),
  });
}

export async function listChildren() {
  return request("/children");
}

export async function getChild(childId) {
  return request(`/children/${childId}`);
}

// ── Assessments ───────────────────────────────────────────────────────────────

export async function startAssessment(childId) {
  return request("/assessments", {
    method: "POST",
    body: JSON.stringify({ child_id: childId }),
  });
}

export async function submitResponses(assessmentId, responses) {
  return request(`/assessments/${assessmentId}/responses`, {
    method: "POST",
    body: JSON.stringify({ responses }),
  });
}

export async function completeAssessment(assessmentId, mainConcern = null) {
  const params = mainConcern ? `?main_concern=${encodeURIComponent(mainConcern)}` : "";
  return request(`/assessments/${assessmentId}/complete${params}`, { method: "POST" });
}

export async function getTaskStatus(assessmentId) {
  return request(`/assessments/${assessmentId}/task-status`);
}

export async function completeDomainAssessment(assessmentId, domain, indexedAnswers, mainConcern = null) {
  const params = new URLSearchParams({ domain });
  if (mainConcern) params.set("main_concern", mainConcern);
  return request(`/assessments/${assessmentId}/complete-domain?${params}`, {
    method: "POST",
    body: JSON.stringify(indexedAnswers),
  });
}

// ── Recommendations ───────────────────────────────────────────────────────────

export async function getChildRecommendations(childId) {
  return request(`/recommendations/children/${childId}`);
}

// ── Interactions ──────────────────────────────────────────────────────────────

export async function setInteraction(childId, resourceId, state, snapshotId = null) {
  return request(`/children/${childId}/resources/${encodeURIComponent(resourceId)}/interaction`, {
    method: "PUT",
    body: JSON.stringify({ state, snapshot_id: snapshotId }),
  });
}

export async function listInteractions(childId) {
  return request(`/children/${childId}/resource-interactions`);
}

// ── Journal ───────────────────────────────────────────────────────────────────

export async function createJournalEntry(childId, entry) {
  return request(`/children/${childId}/journal`, {
    method: "POST",
    body: JSON.stringify(entry),
  });
}

/** Sends only the text, never the child's name or profile. Nothing is saved. */
export async function suggestJournalDetails(text) {
  return request("/journal/suggest", { method: "POST", body: JSON.stringify({ text }) });
}

export async function listJournalEntries(childId) {
  return request(`/children/${childId}/journal`);
}

export async function deleteJournalEntry(childId, entryId) {
  return request(`/children/${childId}/journal/${entryId}`, { method: "DELETE" });
}

export async function listPatterns(childId) {
  return request(`/children/${childId}/patterns`);
}

// ── Progress ──────────────────────────────────────────────────────────────────

export async function getProgress(childId) {
  return request(`/children/${childId}/progress`);
}

export async function getDashboard(childId) {
  return request(`/children/${childId}/dashboard`);
}
