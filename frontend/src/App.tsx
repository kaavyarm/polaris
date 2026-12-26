import { useEffect, useRef, useState } from "react";
import "./App.css";
import { analyticsReset, identify, track } from "./analytics";
import { useAssessment } from "./hooks/useAssessment";
import { useAuth } from "./hooks/useAuth";
import { useInteractions } from "./hooks/useInteractions";
import { useJournal } from "./hooks/useJournal";
import { useProgress } from "./hooks/useProgress";
import OnboardingPage from "./pages/OnboardingPage";
import RecommendationsPage from "./pages/RecommendationsPage";
import DomainAssessmentPage from "./pages/DomainAssessmentPage";
import JournalPage from "./pages/JournalPage";
import DashboardPage from "./pages/DashboardPage";
import AuthPage from "./pages/AuthPage";
import ChildProfilePage from "./pages/ChildProfilePage";
import CreateChildPage from "./pages/CreateChildPage";
import {
  completeAssessment,
  completeDomainAssessment,
  getTaskStatus,
  listChildren,
  startAssessment,
  submitResponses,
  tokenStore,
} from "./services/api";
import type { IndexedAnswers } from "./logic/domainAssessmentEngine";
import type { InteractionState, NewJournalEntry } from "./types/api";
import type { Domain, Scores } from "./types/domain";
import { asList, asText } from "./types/questionTypes";

const STORAGE_KEYS = {
  subdomainScores: "polaris_subdomainScores",
  completedDomains: "polaris_completedDomains",
  activeChildId: "polaris_activeChildId",
  activeAssessmentId: "polaris_activeAssessmentId",
};

type Page =
  | "onboarding"
  | "auth"
  | "createChild"
  | "childProfile"
  | "domainAssessment"
  | "journal"
  | "dashboard"
  | "recommendations";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function App() {
  const assessment = useAssessment();
  const auth = useAuth();

  const mainConcern = asText(assessment.universalAnswers.main_concern);

  const [page, setPage] = useState<Page>("onboarding");
  const [activeDomain, setActiveDomain] = useState<Domain | null>(null);
  const [subdomainScores, setSubdomainScores] = useState<Scores>(() =>
    readStorage(STORAGE_KEYS.subdomainScores, {})
  );
  const [completedDomains, setCompletedDomains] = useState(() => {
    const arr = readStorage<Domain[]>(STORAGE_KEYS.completedDomains, []);
    return new Set(arr);
  });

  // Backend-linked state (optional — only when logged in)
  const [activeChildId, setActiveChildId] = useState<string | null>(() =>
    readStorage(STORAGE_KEYS.activeChildId, null)
  );
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(() =>
    readStorage(STORAGE_KEYS.activeAssessmentId, null)
  );

  const { interactions, interact, clearInteractions } = useInteractions(activeChildId);
  const { entries, patterns, loading: journalLoading, addEntry, removeEntry, clearJournal } = useJournal(activeChildId);
  const { dashboard, loading: dashboardLoading, refresh: refreshDashboard, clearProgress } = useProgress(activeChildId);

  const assessmentCompletedRef = useRef(false);

  // Handle magic-link verify redirect: /auth/verify?token=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (!token) return;
    window.history.replaceState({}, "", window.location.pathname);
    auth.verify(token).then((ok) => {
      if (ok) handleAuthSuccess();
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fire once on mount: detect first vs. return visit
  useEffect(() => {
    const isReturn = !!localStorage.getItem("polaris_first_visit");
    if (!isReturn) localStorage.setItem("polaris_first_visit", Date.now().toString());
    track("onboarding_started", { is_return_visit: isReturn });
  }, []);

  // Fire once when the assessment finishes
  useEffect(() => {
    if (assessment.isComplete && !assessmentCompletedRef.current) {
      assessmentCompletedRef.current = true;
      track("assessment_completed", {
        domain_count: Object.keys(assessment.finalScores).length,
      });
    }
  }, [assessment.isComplete, assessment.finalScores]);

  // Identify authenticated users
  useEffect(() => {
    if (activeChildId) identify(activeChildId);
  }, [activeChildId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.subdomainScores, JSON.stringify(subdomainScores));
  }, [subdomainScores]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.completedDomains, JSON.stringify([...completedDomains]));
  }, [completedDomains]);

  useEffect(() => {
    if (activeChildId) localStorage.setItem(STORAGE_KEYS.activeChildId, JSON.stringify(activeChildId));
    else localStorage.removeItem(STORAGE_KEYS.activeChildId);
  }, [activeChildId]);

  useEffect(() => {
    if (activeAssessmentId) localStorage.setItem(STORAGE_KEYS.activeAssessmentId, JSON.stringify(activeAssessmentId));
    else localStorage.removeItem(STORAGE_KEYS.activeAssessmentId);
  }, [activeAssessmentId]);

  const currentPage =
    assessment.isComplete && page === "onboarding" ? "recommendations" : page;

  async function handleAuthSuccess() {
    try {
      const children = await listChildren();
      if (children.length > 0) {
        setActiveChildId(children[0].id);
        setPage("childProfile");
      } else {
        setPage("createChild");
      }
    } catch {
      setPage("onboarding");
    }
  }

  function handleStartDomainAssessment(domain: Domain) {
    setActiveDomain(domain);
    setPage("domainAssessment");
  }

  async function handleDomainAssessmentComplete(newSubdomainScores: Scores, answers: IndexedAnswers) {
    if (!activeDomain) return;
    setSubdomainScores((prev) => ({ ...prev, ...newSubdomainScores }));
    setCompletedDomains((prev) => new Set([...prev, activeDomain]));

    if (activeAssessmentId && tokenStore.isLoggedIn()) {
      try {
        await completeDomainAssessment(activeAssessmentId, activeDomain, answers, mainConcern);
      } catch (err) {
        console.error("Backend sync failed for domain assessment:", err);
      }
    }

    setPage("recommendations");
  }

  function handleRestart() {
    assessment.restart();
    clearInteractions();
    clearJournal();
    clearProgress();
    localStorage.removeItem(STORAGE_KEYS.subdomainScores);
    localStorage.removeItem(STORAGE_KEYS.completedDomains);
    localStorage.removeItem(STORAGE_KEYS.activeAssessmentId);
    setPage("onboarding");
    setSubdomainScores({});
    setCompletedDomains(new Set());
    setActiveAssessmentId(null);
    setActiveDomain(null);
    assessmentCompletedRef.current = false;
    analyticsReset();
  }

  // Unlike handleRestart, keeps the journal and saved resources
  function handleNewAssessment() {
    assessment.restart();
    setActiveAssessmentId(null);
    assessmentCompletedRef.current = false;
    setPage("onboarding");
  }

  function handleInteract(resourceId: string, state: InteractionState) {
    interact(resourceId, state);
    track("resource_interacted", { resource_id: resourceId, state });
  }

  async function handleAddEntry(entry: NewJournalEntry) {
    await addEntry(entry);
    track("journal_entry_created"); // no details: the consent screen promises answers are never shared
  }

  // Sync to backend when assessment completes; poll until the background task finishes
  useEffect(() => {
    if (!assessment.isComplete || !tokenStore.isLoggedIn() || !activeChildId) return;

    async function pollUntilDone(assessmentId: string, maxAttempts = 15) {
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const status = await getTaskStatus(assessmentId);
          if (status.status === "success") {
            refreshDashboard();
            return;
          }
          if (status.status === "failure") return;
        } catch {
          // transient error — keep polling
        }
      }
    }

    async function syncToBackend(childId: string) {
      try {
        let assessmentId = activeAssessmentId;
        if (!assessmentId) {
          const a = await startAssessment(childId);
          assessmentId = a.id;
          setActiveAssessmentId(a.id);

          const responses = Object.entries(assessment.universalAnswers).map(
            ([question_id, answer]) => ({ question_id, answer: answer ?? "" })
          );
          if (responses.length > 0) {
            await submitResponses(assessmentId, responses);
          }
        }
        const result = await completeAssessment(assessmentId, mainConcern);
        if (result.status === "pending") {
          pollUntilDone(assessmentId);
        }
      } catch (err) {
        console.error("Backend sync failed for assessment completion:", err);
      }
    }

    syncToBackend(activeChildId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment.isComplete, activeChildId]);

  if (currentPage === "auth") {
    return <AuthPage auth={auth} onAuthenticated={handleAuthSuccess} />;
  }

  if (currentPage === "createChild") {
    return (
      <CreateChildPage
        onCreated={(child) => {
          setActiveChildId(child.id);
          setPage("onboarding"); // shows the plan instead if the questions are already answered
        }}
      />
    );
  }

  if (currentPage === "childProfile" && activeChildId) {
    return (
      <ChildProfilePage
        childId={activeChildId}
        onStartAssessment={handleNewAssessment}
        onViewSupport={() => setPage("recommendations")}
        onBack={() => setPage("onboarding")}
      />
    );
  }

  if (currentPage === "onboarding") {
    return (
      <OnboardingPage
        assessment={assessment}
        onNavigateAuth={() => setPage("auth")}
      />
    );
  }

  if (currentPage === "domainAssessment" && activeDomain) {
    return (
      <DomainAssessmentPage
        domain={activeDomain}
        onComplete={handleDomainAssessmentComplete}
        onBack={() => setPage("recommendations")}
      />
    );
  }

  if (currentPage === "journal") {
    return (
      <JournalPage
        entries={entries}
        patterns={patterns}
        loading={journalLoading}
        onAddEntry={handleAddEntry}
        onDeleteEntry={removeEntry}
        onBack={() => setPage("recommendations")}
      />
    );
  }

  if (currentPage === "dashboard") {
    return (
      <DashboardPage
        dashboard={dashboard}
        loading={dashboardLoading}
        onBack={() => setPage("recommendations")}
        onStartAssessment={handleNewAssessment}
      />
    );
  }

  return (
    <RecommendationsPage
      domainScores={assessment.finalScores}
      subdomainScores={subdomainScores}
      completedDomains={completedDomains}
      mainConcern={mainConcern}
      diagnoses={asList(assessment.universalAnswers.diagnoses)}
      interactions={interactions}
      patterns={patterns}
      onInteract={handleInteract}
      onOpenJournal={() => setPage("journal")}
      onOpenDashboard={() => { refreshDashboard(); setPage("dashboard"); }}
      onStartDomainAssessment={handleStartDomainAssessment}
      onRestart={handleRestart}
      onOpenAccount={() => {
        if (!auth.isLoggedIn) setPage("auth");
        else if (activeChildId) setPage("childProfile");
        else setPage("createChild");
      }}
      isLoggedIn={auth.isLoggedIn}
    />
  );
}

export default App;
