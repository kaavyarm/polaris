import { describe, it, expect } from "vitest";
import { resourceLibrary } from "../../frontend/src/data/resourceLibrary.js";

const VALID_TYPES = new Set([
  "Assessment",
  "Professional",
  "Intervention",
  "Daily Tools & Techniques",
]);

const VALID_DOMAIN_KEYS = new Set([
  "Communication",
  "Social Interaction",
  "Repetitive Behaviors",
  "Sensory Processing",
  "Emotional Regulation",
  "Daily Function",
  "_anyDomain",
  "_any2Domains",
  "_any3Domains",
]);

const AGGREGATE_SUBDOMAIN_KEYS = new Set([
  "_anySubdomain",
  "_any2Subdomains",
  "_any3Subdomains",
  "_multipleSubdomains",
  "_anySEN",
]);

const VALID_SUBDOMAIN_PREFIXES = new Set(["COM", "SOC", "RRB", "SEN", "EMO", "DLY"]);

describe("resourceLibrary - counts", () => {
  it("has 223 resources in total", () => {
    expect(resourceLibrary.length).toBe(223);
  });

  it("has the expected count per type", () => {
    const counts = {};
    resourceLibrary.forEach((r) => {
      counts[r.type] = (counts[r.type] ?? 0) + 1;
    });
    expect(counts["Assessment"]).toBe(38);
    expect(counts["Professional"]).toBe(23);
    expect(counts["Intervention"]).toBe(82);
    expect(counts["Daily Tools & Techniques"]).toBe(80);
  });
});

describe("resourceLibrary - uniqueness and required fields", () => {
  it("all resource IDs are unique", () => {
    const ids = resourceLibrary.map((r) => r.id);
    expect(new Set(ids).size).toBe(resourceLibrary.length);
  });

  it("every resource has the five required fields", () => {
    resourceLibrary.forEach((r) => {
      expect(r.id, `id missing`).toBeTruthy();
      expect(r.type, `type missing on ${r.id}`).toBeTruthy();
      expect(r.title, `title missing on ${r.id}`).toBeTruthy();
      expect(r.domainUnlocks, `domainUnlocks missing on ${r.id}`).toBeDefined();
      expect(r.subdomainUnlocks, `subdomainUnlocks missing on ${r.id}`).toBeDefined();
    });
  });

  it("every resource has at least one domain unlock condition", () => {
    resourceLibrary.forEach((r) => {
      expect(
        Object.keys(r.domainUnlocks).length,
        `No domainUnlocks entries on ${r.id}`
      ).toBeGreaterThan(0);
    });
  });
});

describe("resourceLibrary - type validity", () => {
  it("all resource types are from the expected set", () => {
    resourceLibrary.forEach((r) => {
      expect(VALID_TYPES.has(r.type), `Invalid type "${r.type}" on ${r.id}`).toBe(true);
    });
  });
});

describe("resourceLibrary - unlock key validity", () => {
  it("domain unlock keys are valid domain names or aggregate keys", () => {
    resourceLibrary.forEach((r) => {
      Object.keys(r.domainUnlocks).forEach((key) => {
        expect(
          VALID_DOMAIN_KEYS.has(key),
          `Invalid domain key "${key}" on ${r.id}`
        ).toBe(true);
      });
    });
  });

  it("subdomain unlock keys use valid prefixes or are aggregate keys", () => {
    resourceLibrary.forEach((r) => {
      Object.keys(r.subdomainUnlocks).forEach((key) => {
        const isAggregate = AGGREGATE_SUBDOMAIN_KEYS.has(key);
        const prefix = key.split(".")[0];
        expect(
          isAggregate || VALID_SUBDOMAIN_PREFIXES.has(prefix),
          `Invalid subdomain key "${key}" on ${r.id}`
        ).toBe(true);
      });
    });
  });

  it("all unlock threshold values are numbers between 0 and 100", () => {
    resourceLibrary.forEach((r) => {
      Object.entries(r.domainUnlocks).forEach(([key, val]) => {
        expect(typeof val, `Non-number threshold for "${key}" on ${r.id}`).toBe("number");
        expect(val >= 0 && val <= 100, `Threshold ${val} out of range on ${r.id}`).toBe(true);
      });
      Object.entries(r.subdomainUnlocks).forEach(([key, val]) => {
        expect(typeof val, `Non-number threshold for "${key}" on ${r.id}`).toBe("number");
        expect(val >= 0 && val <= 100, `Threshold ${val} out of range on ${r.id}`).toBe(true);
      });
    });
  });
});

describe("resourceLibrary - ID format", () => {
  it("Assessment IDs start with ASMT_", () => {
    resourceLibrary
      .filter((r) => r.type === "Assessment")
      .forEach((r) => {
        expect(r.id.startsWith("ASMT_"), `ID "${r.id}" doesn't start with ASMT_`).toBe(true);
      });
  });

  it("Professional IDs start with PROF_", () => {
    resourceLibrary
      .filter((r) => r.type === "Professional")
      .forEach((r) => {
        expect(r.id.startsWith("PROF_"), `ID "${r.id}" doesn't start with PROF_`).toBe(true);
      });
  });

  it("Intervention IDs start with INT_", () => {
    resourceLibrary
      .filter((r) => r.type === "Intervention")
      .forEach((r) => {
        expect(r.id.startsWith("INT_"), `ID "${r.id}" doesn't start with INT_`).toBe(true);
      });
  });

  it("Daily Tools & Techniques IDs start with TOOL_", () => {
    resourceLibrary
      .filter((r) => r.type === "Daily Tools & Techniques")
      .forEach((r) => {
        expect(r.id.startsWith("TOOL_"), `ID "${r.id}" doesn't start with TOOL_`).toBe(true);
      });
  });
});
