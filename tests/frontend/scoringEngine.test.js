import { describe, it, expect } from "vitest";
import {
  scoreScale,
  calculateSectionScores,
  getSupportLevel,
} from "../../frontend/src/logic/scoringEngine.js";

describe("scoreScale", () => {
  it("maps Never→0, Rarely→1, Sometimes→2.5, Often→4, Almost always→5 for positive direction", () => {
    expect(scoreScale("Never", "positive")).toBe(0);
    expect(scoreScale("Rarely", "positive")).toBe(1);
    expect(scoreScale("Sometimes", "positive")).toBe(2.5);
    expect(scoreScale("Often", "positive")).toBe(4);
    expect(scoreScale("Almost always", "positive")).toBe(5);
  });

  it("inverts the scale for negative direction", () => {
    expect(scoreScale("Never", "negative")).toBe(5);
    expect(scoreScale("Rarely", "negative")).toBe(4);
    expect(scoreScale("Sometimes", "negative")).toBe(2.5);
    expect(scoreScale("Often", "negative")).toBe(1);
    expect(scoreScale("Almost always", "negative")).toBe(0);
  });

  it("defaults to positive scale for an unknown direction", () => {
    expect(scoreScale("Often", "something-else")).toBe(4);
    expect(scoreScale("Never", undefined)).toBe(0);
  });

  it("returns undefined for an unrecognized answer string", () => {
    expect(scoreScale("Occasionally", "positive")).toBeUndefined();
  });
});

describe("getSupportLevel", () => {
  it("returns green at and above the LOWER threshold (80)", () => {
    expect(getSupportLevel(100)).toEqual({ label: "Lower support need", color: "green" });
    expect(getSupportLevel(80)).toEqual({ label: "Lower support need", color: "green" });
  });

  it("returns yellow between the MODERATE and LOWER thresholds (50–79)", () => {
    expect(getSupportLevel(79)).toEqual({ label: "Moderate support need", color: "yellow" });
    expect(getSupportLevel(65)).toEqual({ label: "Moderate support need", color: "yellow" });
    expect(getSupportLevel(50)).toEqual({ label: "Moderate support need", color: "yellow" });
  });

  it("returns red below the MODERATE threshold (50)", () => {
    expect(getSupportLevel(49)).toEqual({ label: "Higher support need", color: "red" });
    expect(getSupportLevel(0)).toEqual({ label: "Higher support need", color: "red" });
  });
});

describe("calculateSectionScores", () => {
  it("returns a percentage for a single answered SCALE question", () => {
    const questions = [
      { id: "q1", category: "Communication", type: "scale", direction: "positive" },
    ];
    // Often (positive) = 4/5 = 80%
    expect(calculateSectionScores(questions, { q1: "Often" })).toEqual({
      Communication: 80,
    });
  });

  it("aggregates scores from multiple questions in the same category", () => {
    const questions = [
      { id: "q1", category: "Communication", type: "scale", direction: "positive" },
      { id: "q2", category: "Communication", type: "scale", direction: "positive" },
    ];
    // Often=4, Almost always=5 → (4+5)/(5+5) = 90%
    expect(
      calculateSectionScores(questions, { q1: "Often", q2: "Almost always" })
    ).toEqual({ Communication: 90 });
  });

  it("correctly scores negative-direction SCALE questions", () => {
    const questions = [
      { id: "q1", category: "Repetitive Behaviors", type: "scale", direction: "negative" },
    ];
    // Rarely (negative) = 4/5 = 80%
    expect(calculateSectionScores(questions, { q1: "Rarely" })).toEqual({
      "Repetitive Behaviors": 80,
    });
  });

  it("uses scoreMap values for CHOICE questions", () => {
    const questions = [
      { id: "q1", category: "Communication", type: "choice", scoreMap: { Yes: 5, No: 0 } },
    ];
    expect(calculateSectionScores(questions, { q1: "Yes" })).toEqual({ Communication: 100 });
    expect(calculateSectionScores(questions, { q1: "No" })).toEqual({ Communication: 0 });
  });

  it("skips questions with no matching answer", () => {
    const questions = [
      { id: "q1", category: "Communication", type: "scale", direction: "positive" },
      { id: "q2", category: "Communication", type: "scale", direction: "positive" },
    ];
    // Only q1 answered — denominator is 5, not 10
    expect(calculateSectionScores(questions, { q1: "Often" })).toEqual({ Communication: 80 });
  });

  it("skips MULTI questions and CHOICE questions without a scoreMap", () => {
    const questions = [
      { id: "q1", category: "Child Profile", type: "multi" },
      { id: "q2", category: "Child Profile", type: "choice" },
    ];
    expect(calculateSectionScores(questions, { q1: ["A"], q2: "A" })).toEqual({});
  });

  it("builds separate scores for different categories", () => {
    const questions = [
      { id: "q1", category: "Communication", type: "scale", direction: "positive" },
      { id: "q2", category: "Social Interaction", type: "scale", direction: "positive" },
    ];
    // q1 Often=4/5=80%, q2 Sometimes=2.5/5=50%
    expect(
      calculateSectionScores(questions, { q1: "Often", q2: "Sometimes" })
    ).toEqual({ Communication: 80, "Social Interaction": 50 });
  });

  it("returns empty object when no questions are answered", () => {
    const questions = [
      { id: "q1", category: "Communication", type: "scale", direction: "positive" },
    ];
    expect(calculateSectionScores(questions, {})).toEqual({});
  });
});
