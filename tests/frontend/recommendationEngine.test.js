import { describe, it, expect } from "vitest";
import { getRecommendations } from "../../frontend/src/logic/recommendationEngine.js";

const ALL_DOMAINS_LOW = {
  Communication: 20,
  "Social Interaction": 20,
  "Repetitive Behaviors": 20,
  "Sensory Processing": 20,
  "Emotional Regulation": 20,
  "Daily Function": 20,
};

describe("getRecommendations - return shape", () => {
  it("always returns the four expected section keys", () => {
    const result = getRecommendations({}, {}, undefined, []);
    expect(result).toHaveProperty("Assessments");
    expect(result).toHaveProperty("Professionals");
    expect(result).toHaveProperty("Interventions");
    expect(result).toHaveProperty("Daily Tools & Techniques");
  });

  it("returns arrays in every section", () => {
    const result = getRecommendations(ALL_DOMAINS_LOW, {}, "Communication", []);
    expect(Array.isArray(result.Assessments)).toBe(true);
    expect(Array.isArray(result.Professionals)).toBe(true);
    expect(Array.isArray(result.Interventions)).toBe(true);
    expect(Array.isArray(result["Daily Tools & Techniques"])).toBe(true);
  });

  it("returns empty arrays when no domain scores are provided", () => {
    const result = getRecommendations({}, {}, undefined, []);
    expect(result.Assessments).toHaveLength(0);
    expect(result.Professionals).toHaveLength(0);
    expect(result.Interventions).toHaveLength(0);
    expect(result["Daily Tools & Techniques"]).toHaveLength(0);
  });
});

describe("getRecommendations - domain-level filtering", () => {
  it("includes ASMT_001 when Communication score is at or below its threshold (80)", () => {
    // ASMT_001: domainUnlocks { Communication: 80 }
    const result = getRecommendations(
      { Communication: 80 },
      {},
      "Communication",
      []
    );
    const ids = result.Assessments.map((r) => r.id);
    expect(ids).toContain("ASMT_001");
  });

  it("excludes ASMT_001 when Communication score is above its domain threshold", () => {
    // Score 90 > 80 → domain check fails; no subdomain data → use domain check
    const result = getRecommendations(
      { Communication: 90 },
      {},
      "Communication",
      []
    );
    const ids = result.Assessments.map((r) => r.id);
    expect(ids).not.toContain("ASMT_001");
  });

  it("includes resources whose _anyDomain threshold is met by any domain", () => {
    // Resources with _anyDomain key unlock if any domain score ≤ threshold
    const result = getRecommendations(
      { Communication: 20 },
      {},
      "Communication",
      []
    );
    const all = [
      ...result.Assessments,
      ...result.Professionals,
      ...result.Interventions,
      ...result["Daily Tools & Techniques"],
    ];
    expect(all.length).toBeGreaterThan(0);
  });
});

describe("getRecommendations - subdomain supersedes domain logic", () => {
  it("excludes a resource when subdomain data overrides a passing domain condition", () => {
    // ASMT_001: domainUnlocks { Communication: 80 }, subdomainUnlocks { COM.REC: 75, COM.EXP: 75 }
    // Domain score 60 ≤ 80 would pass, but COM.REC=80 > 75 and COM.EXP=80 > 75 → both fail
    const result = getRecommendations(
      { Communication: 60 },
      { "COM.REC": 80, "COM.EXP": 80 },
      "Communication",
      []
    );
    const ids = result.Assessments.map((r) => r.id);
    expect(ids).not.toContain("ASMT_001");
  });

  it("includes a resource via subdomain even when its domain condition fails", () => {
    // ASMT_001: domainUnlocks { Communication: 80 }
    // Communication score 90 > 80 → domain check fails
    // subdomainUnlocks { COM.REC: 75, COM.EXP: 75 } → COM.REC=65 ≤ 75 → passes
    const result = getRecommendations(
      { Communication: 90 },
      { "COM.REC": 65, "COM.EXP": 70 },
      "Communication",
      []
    );
    const ids = result.Assessments.map((r) => r.id);
    expect(ids).toContain("ASMT_001");
  });

  it("uses domain conditions when no relevant subdomain data is present", () => {
    // ASMT_001 needs COM.* subdomain data to switch to subdomain mode
    // SEN.* data is irrelevant to ASMT_001 → domain check is used
    const resultWithSenData = getRecommendations(
      { Communication: 60 },
      { "SEN.AUD": 50 },
      "Communication",
      []
    );
    const resultNoDomain = getRecommendations(
      { Communication: 90 },
      { "SEN.AUD": 50 },
      "Communication",
      []
    );
    // COM score 60 ≤ 80 → included; COM score 90 > 80 → excluded (domain used, not subdomain)
    expect(resultWithSenData.Assessments.map((r) => r.id)).toContain("ASMT_001");
    expect(resultNoDomain.Assessments.map((r) => r.id)).not.toContain("ASMT_001");
  });
});

describe("getRecommendations - top-10 limit", () => {
  it("caps each section at 10 resources when many match", () => {
    // Very low scores maximise matches across all types
    const result = getRecommendations(ALL_DOMAINS_LOW, {}, "Communication", []);
    expect(result.Assessments.length).toBeLessThanOrEqual(10);
    expect(result.Professionals.length).toBeLessThanOrEqual(10);
    expect(result.Interventions.length).toBeLessThanOrEqual(10);
    expect(result["Daily Tools & Techniques"].length).toBeLessThanOrEqual(10);
  });

  it("returns all resources when fewer than 10 match per section", () => {
    // Only Communication score low — limits which resources unlock
    const result = getRecommendations({ Communication: 65 }, {}, "Communication", []);
    expect(result.Assessments.length).toBeGreaterThan(0);
    expect(result.Assessments.length).toBeLessThanOrEqual(10);
  });
});

describe("getRecommendations - ranking / primary domain", () => {
  it("places primary-domain resources before off-domain resources in each section", () => {
    // mainConcern "Communication" → primaryDomain "Communication"
    // ASMT_001 (COM) gets +1000 relevance bonus; ASMT_007 (Social Interaction only) gets none
    const result = getRecommendations(
      { Communication: 60, "Social Interaction": 60 },
      {},
      "Communication",
      []
    );
    const assessments = result.Assessments;
    const comIds = new Set(["ASMT_001", "ASMT_002", "ASMT_003", "ASMT_004", "ASMT_005"]);
    const firstAsmtIndex = assessments.findIndex((r) => comIds.has(r.id));
    const asmt007Index = assessments.findIndex((r) => r.id === "ASMT_007");

    // ASMT_007 (Social Interaction) should appear after Communication-specific assessments
    if (firstAsmtIndex !== -1 && asmt007Index !== -1) {
      expect(firstAsmtIndex).toBeLessThan(asmt007Index);
    }
  });

  it("still returns results with no mainConcern provided", () => {
    const result = getRecommendations(ALL_DOMAINS_LOW, {}, undefined, []);
    const total =
      result.Assessments.length +
      result.Professionals.length +
      result.Interventions.length +
      result["Daily Tools & Techniques"].length;
    expect(total).toBeGreaterThan(0);
  });
});
