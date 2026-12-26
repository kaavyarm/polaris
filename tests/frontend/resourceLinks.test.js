import { describe, expect, it } from "vitest";
import { resourceLibrary } from "../../frontend/src/data/resourceLibrary.js";
import { getLocalHelp, getResourceLinks } from "../../frontend/src/data/resourceLinks.js";
import { getRecommendations } from "../../frontend/src/logic/recommendationEngine.js";

const byId = (id) => resourceLibrary.find((r) => r.id === id);

describe("resource links", () => {
  it("gives every resource at least one https link", () => {
    for (const resource of resourceLibrary) {
      const links = getResourceLinks(resource);
      expect(links.length, resource.title).toBeGreaterThan(0);
      for (const link of links) expect(link?.url, resource.title).toMatch(/^https:\/\//);
    }
  });

  it("points safety resources to crisis support first", () => {
    const safety = resourceLibrary.filter((r) => /self-injury|aggression|safety plan/i.test(r.title));
    expect(safety.length).toBeGreaterThan(0);
    for (const r of safety) expect(getResourceLinks(r)[0].url).toContain("988lifeline");
  });

  it("explains how to find help for people and evaluations, but not home tools", () => {
    expect(getLocalHelp(byId("PROF_007"))).toHaveLength(3);
    expect(getLocalHelp(byId("PROF_017"))[0]).toMatch(/school/i);
    expect(getLocalHelp(byId("TOOL_001"))).toBeNull();
  });
});

describe("recommendation reasons", () => {
  it("uses support levels and never shows a percentage", () => {
    const sections = getRecommendations({ "Sensory Processing": 40 }, { "SEN.AUD": 60 }, "Sensory difficulties");
    const reasons = Object.values(sections).flat().map((r) => r.reason);
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons.join()).not.toMatch(/%/);
    expect(reasons.join()).toMatch(/support need/);
  });
});
