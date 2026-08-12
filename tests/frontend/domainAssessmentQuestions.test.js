import { describe, it, expect } from "vitest";
import {
  domainAssessmentQuestions,
  DOMAIN_LIST,
} from "../../frontend/src/data/domainAssessmentQuestions.js";

const VALID_SUBDOMAIN_PREFIXES = new Set(["COM", "SOC", "RRB", "SEN", "EMO", "DLY"]);

describe("DOMAIN_LIST", () => {
  it("lists all 6 domains in order", () => {
    expect(DOMAIN_LIST).toEqual([
      "Communication",
      "Social Interaction",
      "Repetitive Behaviors",
      "Sensory Processing",
      "Emotional Regulation",
      "Daily Function",
    ]);
  });
});

describe("domainAssessmentQuestions - structure", () => {
  it("has a question array for every domain in DOMAIN_LIST", () => {
    DOMAIN_LIST.forEach((domain) => {
      expect(
        domainAssessmentQuestions[domain],
        `Missing questions for domain: ${domain}`
      ).toBeDefined();
      expect(Array.isArray(domainAssessmentQuestions[domain])).toBe(true);
    });
  });

  it("has exactly 20 questions per domain", () => {
    DOMAIN_LIST.forEach((domain) => {
      expect(
        domainAssessmentQuestions[domain].length,
        `${domain} has wrong question count`
      ).toBe(20);
    });
  });

  it("totals 120 questions across all domains", () => {
    const total = DOMAIN_LIST.reduce(
      (sum, d) => sum + domainAssessmentQuestions[d].length,
      0
    );
    expect(total).toBe(120);
  });
});

describe("domainAssessmentQuestions - uniqueness and required fields", () => {
  it("all question IDs are unique across all domains", () => {
    const allIds = DOMAIN_LIST.flatMap((d) =>
      domainAssessmentQuestions[d].map((q) => q.id)
    );
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it("every question has id, text, direction, and subdomainWeights", () => {
    DOMAIN_LIST.forEach((domain) => {
      domainAssessmentQuestions[domain].forEach((q) => {
        expect(q.id, `id missing in ${domain}`).toBeTruthy();
        expect(q.text, `text missing on ${q.id}`).toBeTruthy();
        expect(q.direction, `direction missing on ${q.id}`).toBeTruthy();
        expect(q.subdomainWeights, `subdomainWeights missing on ${q.id}`).toBeDefined();
      });
    });
  });
});

describe("domainAssessmentQuestions - field validity", () => {
  it("direction is 'positive' or 'negative' for every question", () => {
    DOMAIN_LIST.forEach((domain) => {
      domainAssessmentQuestions[domain].forEach((q) => {
        expect(["positive", "negative"]).toContain(q.direction);
      });
    });
  });

  it("subdomainWeights sum to exactly 5 per question", () => {
    DOMAIN_LIST.forEach((domain) => {
      domainAssessmentQuestions[domain].forEach((q) => {
        const total = Object.values(q.subdomainWeights).reduce((a, b) => a + b, 0);
        expect(total, `Weights don't sum to 5 on ${q.id}`).toBe(5);
      });
    });
  });

  it("subdomain weight keys use valid domain prefixes (COM/SOC/RRB/SEN/EMO/DLY)", () => {
    DOMAIN_LIST.forEach((domain) => {
      domainAssessmentQuestions[domain].forEach((q) => {
        Object.keys(q.subdomainWeights).forEach((key) => {
          const prefix = key.split(".")[0];
          expect(
            VALID_SUBDOMAIN_PREFIXES.has(prefix),
            `Invalid subdomain key "${key}" on ${q.id}`
          ).toBe(true);
        });
      });
    });
  });

  it("all weight values are positive integers", () => {
    DOMAIN_LIST.forEach((domain) => {
      domainAssessmentQuestions[domain].forEach((q) => {
        Object.entries(q.subdomainWeights).forEach(([key, val]) => {
          expect(Number.isInteger(val), `Weight for "${key}" on ${q.id} is not an integer`).toBe(true);
          expect(val, `Weight for "${key}" on ${q.id} must be > 0`).toBeGreaterThan(0);
        });
      });
    });
  });
});

describe("domainAssessmentQuestions - ID format", () => {
  it("Communication questions are prefixed COM_", () => {
    domainAssessmentQuestions["Communication"].forEach((q) => {
      expect(q.id.startsWith("COM_"), `${q.id} doesn't start with COM_`).toBe(true);
    });
  });

  it("Social Interaction questions are prefixed SOC_", () => {
    domainAssessmentQuestions["Social Interaction"].forEach((q) => {
      expect(q.id.startsWith("SOC_"), `${q.id} doesn't start with SOC_`).toBe(true);
    });
  });

  it("each domain's IDs follow <PREFIX>_NNN format", () => {
    const prefixMap = {
      Communication: "COM",
      "Social Interaction": "SOC",
      "Repetitive Behaviors": "RRB",
      "Sensory Processing": "SEN",
      "Emotional Regulation": "EMO",
      "Daily Function": "DLY",
    };
    DOMAIN_LIST.forEach((domain) => {
      const expectedPrefix = prefixMap[domain];
      domainAssessmentQuestions[domain].forEach((q) => {
        expect(
          q.id.startsWith(`${expectedPrefix}_`),
          `${q.id} should start with ${expectedPrefix}_`
        ).toBe(true);
      });
    });
  });
});
