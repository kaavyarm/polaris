import { useState } from "react";
import { getRecommendations } from "../logic/recommendationEngine";
import Disclaimer from "../components/Disclaimer";
import RecommendationSection from "../components/RecommendationSection";
import ResourceModal from "../components/ResourceModal";
import DomainAssessmentCard from "../components/DomainAssessmentCard";
import PatternsPanel from "../components/PatternsPanel";
import { DOMAIN_LIST } from "../data/domainAssessmentQuestions";

const SAVED_STATES = new Set(["saved", "helpful"]);
const ALL_SECTIONS = ["Assessments", "Professionals", "Interventions", "Daily Tools & Techniques"];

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
}) {
  const [selectedResource, setSelectedResource] = useState(null);
  const [activeTab, setActiveTab] = useState("all");

  const recommendations = getRecommendations(
    domainScores,
    subdomainScores,
    mainConcern,
    diagnoses
  );

  function filterForTab(resources) {
    if (activeTab === "saved") return resources.filter((r) => SAVED_STATES.has(interactions?.[r.id]));
    return resources.filter((r) => interactions?.[r.id] !== "dismissed");
  }

  const filtered = {
    Assessments: filterForTab(recommendations.Assessments),
    Professionals: filterForTab(recommendations.Professionals),
    Interventions: filterForTab(recommendations.Interventions),
    "Daily Tools & Techniques": filterForTab(recommendations["Daily Tools & Techniques"]),
  };

  const hasSubdomainData = Object.keys(subdomainScores).length > 0;
  const savedCount = Object.values(interactions ?? {}).filter((s) => SAVED_STATES.has(s)).length;
  const totalFiltered = ALL_SECTIONS.reduce((acc, s) => acc + filtered[s].length, 0);
  const totalAll = ALL_SECTIONS.reduce((acc, s) => acc + recommendations[s].length, 0);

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
              <h1>Your Support Plan</h1>
              <div className="recommendationsPage__navBtns">
                <button className="journalNavBtn" onClick={onOpenJournal}>
                  Journal {patterns?.length > 0 ? `· ${patterns.length} pattern${patterns.length > 1 ? "s" : ""}` : ""}
                </button>
                <button className="journalNavBtn" onClick={onOpenDashboard}>
                  Progress
                </button>
              </div>
            </div>
            <p>
              Based on your responses
              {hasSubdomainData ? " and deep-dive assessments" : ""}.
            </p>
          </div>

          {patterns?.length > 0 && (
            <PatternsPanel patterns={patterns} />
          )}

          <div className="recommendationsTabs">
            <button
              className={`recommendationsTab${activeTab === "all" ? " recommendationsTab--active" : ""}`}
              onClick={() => setActiveTab("all")}
            >
              All ({totalAll})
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
                  ? "No saved resources yet. Use the \"Save\" button on any recommendation to track resources you want to try."
                  : "No specific resources matched yet. Try completing a domain deep-dive to get targeted recommendations."}
              </p>
            </div>
          ) : (
            <div className="recommendationsPage__content">
              <div className="recommendationsPage__resources">
                {ALL_SECTIONS.map((section) => (
                  <RecommendationSection
                    key={section}
                    type={section}
                    resources={filtered[section]}
                    onResourceClick={setSelectedResource}
                    interactions={interactions}
                    onInteract={onInteract}
                  />
                ))}
              </div>

              {activeTab === "all" && (
                <div className="recommendationsPage__domains">
                  <h2>Explore by Domain</h2>
                  <p>Complete a deep-dive assessment for any domain to unlock more targeted recommendations.</p>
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
