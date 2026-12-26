import { useState } from "react";
import { getRecommendations } from "../logic/recommendationEngine";
import Disclaimer from "../components/Disclaimer";
import RecommendationSection, { type SectionConfig } from "../components/RecommendationSection";
import ResourceModal from "../components/ResourceModal";
import DomainAssessmentCard from "../components/DomainAssessmentCard";
import PatternsPanel from "../components/PatternsPanel";
import { DOMAIN_LIST } from "../data/domainAssessmentQuestions";
import type { OnInteract } from "../components/InteractionButtons";
import type { Interactions, InteractionState, Pattern } from "../types/api";
import type {
  Domain,
  Recommendation,
  Recommendations,
  RecommendationSectionName,
  Scores,
} from "../types/domain";

const isSavedState = (state?: InteractionState) => state === "saved" || state === "helpful";

// Plain-language labels for each resource section
const SECTION_CONFIG: Record<RecommendationSectionName, SectionConfig> = {
  Assessments: {
    label: "Get an evaluation",
    subtitle: "Professional assessments that will give you clearer answers",
    emoji: "🔍",
  },
  Professionals: {
    label: "Find someone to help",
    subtitle: "Specialists who work with children like yours",
    emoji: "🤝",
  },
  Interventions: {
    label: "Approaches that may help",
    subtitle: "Evidence-based strategies to try with support",
    emoji: "💡",
  },
  "Daily Tools & Techniques": {
    label: "Try this at home today",
    subtitle: "Practical things you can start right now",
    emoji: "🏠",
  },
};

const ALL_SECTIONS = Object.keys(SECTION_CONFIG) as RecommendationSectionName[];
const START_HERE_ORDER: RecommendationSectionName[] = ["Daily Tools & Techniques", "Interventions", "Professionals", "Assessments"];

interface StartHereStripProps {
  recommendations: Recommendations;
  interactions: Interactions;
  onInteract: OnInteract;
  onResourceClick: (resource: Recommendation) => void;
}

function StartHereStrip({ recommendations, interactions, onInteract, onResourceClick }: StartHereStripProps) {
  // Pick the top non-dismissed resource from each section, in priority order
  const picks: (Recommendation & { _section: RecommendationSectionName })[] = [];
  for (const section of START_HERE_ORDER) {
    const list = recommendations[section];
    const top = list.find((r) => interactions[r.id] !== "dismissed");
    if (top && picks.length < 3) picks.push({ ...top, _section: section });
  }
  if (!picks.length) return null;

  return (
    <div className="startHere">
      <h2 className="startHere__title">Where to begin</h2>
      <p className="startHere__subtitle">Your three highest-priority next steps</p>
      <div className="startHere__cards">
        {picks.map((resource) => {
          const config = SECTION_CONFIG[resource._section];
          const current = interactions[resource.id];
          const savedState = isSavedState(current) ? current : undefined;
          return (
            <div
              key={resource.id}
              className={`startHereCard${savedState ? " startHereCard--saved" : ""}`}
              onClick={() => onResourceClick(resource)}
            >
              <div className="startHereCard__badge">{config.emoji} {config.label}</div>
              <h3 className="startHereCard__title">{resource.title}</h3>
              {resource.reason && (
                <p className="startHereCard__reason">{resource.reason}</p>
              )}
              <div className="startHereCard__footer">
                <button
                  className="startHereCard__save"
                  onClick={(e) => { e.stopPropagation(); onInteract(resource.id, savedState ?? "saved"); }}
                >
                  {savedState ? "✓ Saved" : "+ Save"}
                </button>
                <button className="startHereCard__cta" aria-label={`View details: ${resource.title}`}>View details →</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface RecommendationsPageProps {
  domainScores: Scores;
  subdomainScores: Scores;
  completedDomains: Set<Domain>;
  mainConcern?: string;
  diagnoses: string[];
  interactions: Interactions;
  patterns: Pattern[];
  onInteract: OnInteract;
  onOpenJournal: () => void;
  onOpenDashboard: () => void;
  onStartDomainAssessment: (domain: Domain) => void;
  onRestart: () => void;
  onOpenAccount: () => void;
  isLoggedIn: boolean;
}

function RecommendationsPage({
  domainScores,
  subdomainScores,
  completedDomains,
  mainConcern,
  diagnoses,
  interactions,
  patterns,
  onInteract,
  onOpenJournal,
  onOpenDashboard,
  onStartDomainAssessment,
  onRestart,
  onOpenAccount,
  isLoggedIn,
}: RecommendationsPageProps) {
  const [selectedResource, setSelectedResource] = useState<Recommendation | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "saved">("all");

  const recommendations = getRecommendations(
    domainScores,
    subdomainScores,
    mainConcern,
    diagnoses
  );

  function filterForTab(resources: Recommendation[]) {
    if (activeTab === "saved") return resources.filter((r) => isSavedState(interactions[r.id]));
    return resources.filter((r) => interactions[r.id] !== "dismissed");
  }

  const filtered = Object.fromEntries(
    ALL_SECTIONS.map((s) => [s, filterForTab(recommendations[s])])
  ) as Recommendations;

  const hasSubdomainData = Object.keys(subdomainScores).length > 0;
  const savedCount = Object.values(interactions).filter(isSavedState).length;
  const totalFiltered = ALL_SECTIONS.reduce((acc, s) => acc + filtered[s].length, 0);

  function handleRestart() {
    if (window.confirm("Start over? Your current support plan and assessments will be cleared.")) {
      onRestart();
    }
  }

  return (
    <main className="app">
      <section className="shell">
        <div className="recommendationsPage">
          <div className="recommendationsPage__header">
            <div className="recommendationsPage__titleRow">
              <div>
                <h1>Your Support Plan</h1>
                <p className="recommendationsPage__subtitle">
                  Personalised for your child
                  {hasSubdomainData ? " · based on your detailed assessments" : ""}.
                </p>
              </div>
              <div className="recommendationsPage__navBtns">
                <button className="journalNavBtn" onClick={onOpenJournal}>
                  {patterns?.length > 0 ? `📓 Journal · ${patterns.length} pattern${patterns.length > 1 ? "s" : ""}` : "📓 Journal"}
                </button>
                <button className="journalNavBtn" onClick={onOpenDashboard}>
                  📊 Progress
                </button>
                <button className="journalNavBtn" onClick={onOpenAccount}>
                  {isLoggedIn ? "👤 Account" : "👤 Sign in to save"}
                </button>
              </div>
            </div>
          </div>

          {patterns?.length > 0 && <PatternsPanel patterns={patterns} />}

          {activeTab === "all" && (
            <StartHereStrip
              recommendations={recommendations}
              interactions={interactions}
              onInteract={onInteract}
              onResourceClick={setSelectedResource}
            />
          )}

          <div className="recommendationsTabs">
            <button
              className={`recommendationsTab${activeTab === "all" ? " recommendationsTab--active" : ""}`}
              onClick={() => setActiveTab("all")}
            >
              All resources
            </button>
            <button
              className={`recommendationsTab${activeTab === "saved" ? " recommendationsTab--active" : ""}`}
              onClick={() => setActiveTab("saved")}
            >
              Saved {savedCount > 0 ? `(${savedCount})` : ""}
            </button>
          </div>

          {totalFiltered === 0 ? (
            <div className="emptyState">
              <p className="emptyState__text">
                {activeTab === "saved"
                  ? "Nothing saved yet. Hit \"+ Save\" on any resource you want to come back to."
                  : "No resources matched yet. Try completing a deep-dive for one of the domains below."}
              </p>
            </div>
          ) : (
            <div className="recommendationsPage__content">
              <div className="recommendationsPage__resources">
                {ALL_SECTIONS.map((section) => (
                  <RecommendationSection
                    key={section}
                    config={SECTION_CONFIG[section]}
                    resources={filtered[section]}
                    onResourceClick={setSelectedResource}
                    interactions={interactions}
                    onInteract={onInteract}
                  />
                ))}
              </div>

              {activeTab === "all" && (
                <div className="recommendationsPage__domains">
                  <h2>Go deeper by area</h2>
                  <p>Complete a deep-dive for any area to unlock more targeted recommendations.</p>
                  <div className="domainCards">
                    {DOMAIN_LIST.map((domain) => (
                      <DomainAssessmentCard
                        key={domain}
                        domain={domain}
                        score={domainScores[domain] ?? 100}
                        isCompleted={completedDomains.has(domain)}
                        onStart={onStartDomainAssessment}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <Disclaimer />
          <button className="restartBtn" onClick={handleRestart}>
            Start over
          </button>
        </div>
      </section>

      {selectedResource && (
        <ResourceModal
          resource={selectedResource}
          onClose={() => setSelectedResource(null)}
        />
      )}
    </main>
  );
}

export default RecommendationsPage;
