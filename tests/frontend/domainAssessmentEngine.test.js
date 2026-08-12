import { describe, it, expect } from "vitest";
import { calculateSubdomainScores } from "../../frontend/src/logic/domainAssessmentEngine.js";
import { domainAssessmentQuestions } from "../../frontend/src/data/domainAssessmentQuestions.js";

// SCALE_VALUE used by the engine: Never=1, Rarely=2, Sometimes=3, Often=4, Almost always=5
// positive contribution = val; negative contribution = 6 - val
// score = Math.round((points / max) * 100)

describe("calculateSubdomainScores", () => {
  it("returns empty object when no answers are provided", () => {
    expect(calculateSubdomainScores("Communication", {})).toEqual({});
  });

  it("returns empty object for an unrecognised domain", () => {
    expect(calculateSubdomainScores("Unknown Domain", { 0: "Often" })).toEqual({});
  });

  it("scores a positive question correctly (Often → 80%)", () => {
    // COM_001 (index 0): direction positive, { "COM.REC": 5 }
    // Often (val=4): contribution=4, points=4×5=20, max=5×5=25 → 80%
    const result = calculateSubdomainScores("Communication", { 0: "Often" });
    expect(result["COM.REC"]).toBe(80);
  });

  it("scores a negative question correctly (Rarely → 80%)", () => {
    // COM_005 (index 4): direction negative, { "COM.REC": 5 }
    // Rarely (val=2): contribution=6−2=4, points=20, max=25 → 80%
    const result = calculateSubdomainScores("Communication", { 4: "Rarely" });
    expect(result["COM.REC"]).toBe(80);
  });

  it("aggregates weights across multiple answered questions", () => {
    // COM_001 (q0): positive { COM.REC:5 }, Often(4) → 20 pts, 25 max
    // COM_002 (q1): positive { COM.REC:5 }, Almost always(5) → 25 pts, 25 max
    // COM.REC: (20+25)/(25+25) = 45/50 = 90%
    const result = calculateSubdomainScores("Communication", {
      0: "Often",
      1: "Almost always",
    });
    expect(result["COM.REC"]).toBe(90);
  });

  it("handles cross-domain subdomain weights", () => {
    // COM_008 (index 7): direction negative, { "COM.FUNC": 4, "EMO.MELT": 1 }
    // Almost always (val=5): contribution=6−5=1
    // COM.FUNC: 1×4=4 pts, 5×4=20 max → 20%
    // EMO.MELT: 1×1=1 pts, 5×1=5 max  → 20%
    const result = calculateSubdomainScores("Communication", { 7: "Almost always" });
    expect(result["COM.FUNC"]).toBe(20);
    expect(result["EMO.MELT"]).toBe(20);
  });

  it("only accounts for questions that received an answer", () => {
    // Answer only q0 — q1 skipped, so denominator stays at 25, not 50
    const resultOne = calculateSubdomainScores("Communication", { 0: "Often" });
    const resultBoth = calculateSubdomainScores("Communication", {
      0: "Often",
      1: "Often",
    });
    // Single answer: 20/25=80%; both answered: (20+20)/50=80% — same percentage here
    expect(resultOne["COM.REC"]).toBe(80);
    expect(resultBoth["COM.REC"]).toBe(80);

    // Verify the denominator actually differs by mixing different answers
    const resultMixed = calculateSubdomainScores("Communication", {
      0: "Often",        // 4 pts
      1: "Almost always", // 5 pts
    });
    expect(resultMixed["COM.REC"]).toBe(90); // 45/50
  });

  it("uses val=3 (Sometimes) for unrecognised answer strings", () => {
    // Default val=3 on a positive question: contribution=3, points=15, max=25 → 60%
    const result = calculateSubdomainScores("Communication", { 0: "Occasionally" });
    expect(result["COM.REC"]).toBe(60);
  });

  it("produces 60% for all subdomains when every answer is Sometimes", () => {
    // Both positive (val=3, contribution=3) and negative (6−3=3) give contribution=3
    // So all subdomains: (3×w)/(5×w) = 60% regardless of weight
    const answers = Object.fromEntries(
      domainAssessmentQuestions["Communication"].map((_, i) => [i, "Sometimes"])
    );
    const result = calculateSubdomainScores("Communication", answers);
    expect(Object.keys(result).length).toBeGreaterThan(0);
    Object.values(result).forEach((score) => {
      expect(score).toBe(60);
    });
  });

  it("produces scores in the 0–100 range for all answers", () => {
    const allDomains = [
      "Communication",
      "Social Interaction",
      "Repetitive Behaviors",
      "Sensory Processing",
      "Emotional Regulation",
      "Daily Function",
    ];
    for (const domain of allDomains) {
      const answers = Object.fromEntries(
        domainAssessmentQuestions[domain].map((_, i) => [i, "Never"])
      );
      const result = calculateSubdomainScores(domain, answers);
      Object.values(result).forEach((score) => {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      });
    }
  });
});
