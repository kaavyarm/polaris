import { describe, it, expect } from "vitest";
import { buildAdaptiveQuestions } from "../../frontend/src/logic/adaptiveEngine.js";
import { MAX_ADAPTIVE_QUESTIONS } from "../../frontend/src/utils/constants.js";

describe("buildAdaptiveQuestions", () => {
  it("returns an empty array when age, diagnoses, and scores are all absent", () => {
    const result = buildAdaptiveQuestions({ child_age: undefined, diagnoses: [] }, {});
    expect(result).toEqual([]);
  });

  it("adds up to 2 age-specific questions for the matching age group", () => {
    const result = buildAdaptiveQuestions(
      { child_age: "Under 2", diagnoses: [] },
      {}
    );
    expect(result.length).toBe(2);
    expect(result.every((q) => q.trigger === "age:Under 2")).toBe(true);
  });

  it("adds age questions for each supported age group", () => {
    for (const age of ["Under 2", "2–3", "4–6"]) {
      const result = buildAdaptiveQuestions({ child_age: age, diagnoses: [] }, {});
      expect(result.length).toBe(2);
      expect(result.every((q) => q.trigger === `age:${age}`)).toBe(true);
    }
  });

  it("adds up to 2 diagnosis-specific questions per diagnosis", () => {
    // ADHD has 2 questions in the bank
    const result = buildAdaptiveQuestions(
      { child_age: undefined, diagnoses: ["ADHD"] },
      {}
    );
    expect(result.length).toBe(2);
    expect(result.every((q) => q.trigger === "diagnosis:ADHD")).toBe(true);
  });

  it("adds diagnosis questions for multiple distinct diagnoses", () => {
    // ADHD (2) + Speech delay (1) = 3 questions
    const result = buildAdaptiveQuestions(
      { child_age: undefined, diagnoses: ["ADHD", "Speech or language delay"] },
      {}
    );
    expect(result.length).toBe(3);
  });

  it("adds 3 questions for the lowest-scoring section and 2 for subsequent ones", () => {
    // Communication (30, lowest) → 3; Social Interaction (60) → 2; total 5
    const result = buildAdaptiveQuestions(
      { child_age: undefined, diagnoses: [] },
      { Communication: 30, "Social Interaction": 60 }
    );
    const comQ = result.filter((q) => q.trigger === "section:Communication");
    const socQ = result.filter((q) => q.trigger === "section:Social Interaction");
    expect(comQ.length).toBe(3);
    expect(socQ.length).toBe(2);
    expect(result.length).toBe(5);
  });

  it("omits sections that scored 80 or above", () => {
    const result = buildAdaptiveQuestions(
      { child_age: undefined, diagnoses: [] },
      { Communication: 30, "Social Interaction": 90 }
    );
    expect(result.some((q) => q.trigger === "section:Social Interaction")).toBe(false);
    expect(result.some((q) => q.trigger === "section:Communication")).toBe(true);
  });

  it("is capped at MAX_ADAPTIVE_QUESTIONS (15)", () => {
    // 2 age + 2 diagnosis + (3+2+2+2+2+2) sections = 17 before cap
    const universalScores = {
      Communication: 10,
      "Social Interaction": 20,
      "Repetitive Behaviors": 30,
      "Sensory Processing": 40,
      "Emotional Regulation": 50,
      "Daily Function": 60,
    };
    const result = buildAdaptiveQuestions(
      { child_age: "Under 2", diagnoses: ["ADHD"], main_concern: "Communication" },
      universalScores
    );
    expect(result.length).toBe(MAX_ADAPTIVE_QUESTIONS);
  });

  it("deduplicates questions with identical trigger and text", () => {
    // Passing the same diagnosis twice would add the ASD question twice before dedup
    // Only 1 ASD question exists in the bank → result should have 1
    const result = buildAdaptiveQuestions(
      {
        child_age: undefined,
        diagnoses: ["Autism Spectrum Disorder", "Autism Spectrum Disorder"],
      },
      {}
    );
    expect(result.length).toBe(1);
  });

  it("assigns unique IDs to all returned questions", () => {
    const result = buildAdaptiveQuestions(
      { child_age: "Under 2", diagnoses: [] },
      { Communication: 30 }
    );
    const ids = result.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("preserves required question fields (trigger, category, type, direction, text)", () => {
    const result = buildAdaptiveQuestions(
      { child_age: "2–3", diagnoses: [] },
      {}
    );
    result.forEach((q) => {
      expect(q.trigger).toBeTruthy();
      expect(q.category).toBeTruthy();
      expect(q.type).toBeTruthy();
      expect(q.direction).toBeTruthy();
      expect(q.text).toBeTruthy();
      expect(q.id).toBeTruthy();
    });
  });
});
