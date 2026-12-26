import type { Resource } from "../types/domain";


// Where a parent can go next for each resource. Every URL was opened and checked on 2026-12-25.
// Prefer public agencies, professional bodies and non-profits; no sponsored or for-profit providers.
export interface ResourceLink {
  label: string;
  source: string;
  url: string;
}

const LINKS = {
  asha: { label: "Find a speech-language pathologist or audiologist", source: "American Speech-Language-Hearing Association", url: "https://find.asha.org/pro/" },
  speech: { label: "About speech and language disorders", source: "American Speech-Language-Hearing Association", url: "https://www.asha.org/public/speech/disorders/" },
  hearing: { label: "About hearing and hearing tests", source: "American Speech-Language-Hearing Association", url: "https://www.asha.org/public/hearing/" },
  aac: { label: "Using AAC (other ways to communicate)", source: "PrAACtical AAC", url: "https://praacticalaac.org/" },
  ot: { label: "What occupational therapy is", source: "American Occupational Therapy Association", url: "https://www.aota.org/about/what-is-ot" },
  sensory: { label: "Sensory processing challenges: signs and how to help", source: "Understood", url: "https://www.understood.org/en/articles/understanding-sensory-processing-challenges" },
  sensoryTherapy: { label: "What to know about sensory integration therapy", source: "American Academy of Pediatrics", url: "https://www.healthychildren.org/English/health-issues/conditions/developmental-disabilities/Pages/Sensory-Integration-Therapy.aspx" },
  pediatrician: { label: "Find a pediatrician", source: "American Academy of Pediatrics", url: "https://www.healthychildren.org/English/tips-tools/find-pediatrician/Pages/Pediatrician-Referral-Service.aspx" },
  autism: { label: "Autism: guides for parents", source: "American Academy of Pediatrics", url: "https://www.healthychildren.org/English/health-issues/conditions/Autism/Pages/default.aspx" },
  sleep: { label: "Healthy sleep for children", source: "American Academy of Pediatrics", url: "https://www.healthychildren.org/English/healthy-living/sleep/Pages/default.aspx" },
  routines: { label: "Why family routines matter", source: "American Academy of Pediatrics", url: "https://www.healthychildren.org/English/family-life/family-dynamics/Pages/The-Importance-of-Family-Routines.aspx" },
  psychologist: { label: "Find a psychologist", source: "American Psychological Association", url: "https://locator.apa.org/" },
  psychiatrist: { label: "Find a child psychiatrist", source: "American Academy of Child and Adolescent Psychiatry", url: "https://www.aacap.org/AACAP/Families_and_Youth/Resources/CAP_Finder.aspx" },
  bcba: { label: "Look up a certified behavior analyst", source: "Behavior Analyst Certification Board", url: "https://services.bacb.com/o.php?page=101135" },
  dietitian: { label: "Find a dietitian", source: "Academy of Nutrition and Dietetics", url: "https://www.eatright.org/find-a-nutrition-expert" },
  pt: { label: "Find a physical therapist", source: "American Physical Therapy Association", url: "https://www.choosept.com/find-a-pt" },
  parentCenter: { label: "Find your state's free Parent Center", source: "Center for Parent Information and Resources", url: "https://www.parentcenterhub.org/find-your-center/" },
  schoolEvaluation: { label: "How to ask for a free school evaluation", source: "Center for Parent Information and Resources", url: "https://www.parentcenterhub.org/evaluation/" },
  iep: { label: "How school support plans (IEPs) work", source: "Center for Parent Information and Resources", url: "https://www.parentcenterhub.org/iep-overview/" },
  earlyIntervention: { label: "Free early intervention, birth to age 3", source: "Center for Parent Information and Resources", url: "https://www.parentcenterhub.org/ei-overview/" },
  familyVoices: { label: "Family-to-family help in your state", source: "Family Voices", url: "https://familyvoices.org/findhelp/" },
  local211: { label: "Find local services, or call 211", source: "United Way", url: "https://211.org/" },
  crisis: { label: "Call or text 988 for urgent emotional support", source: "988 Suicide & Crisis Lifeline", url: "https://988lifeline.org/" },
  practices: { label: "Free step-by-step lessons on strategies like this", source: "AFIRM, University of North Carolina", url: "https://afirm.fpg.unc.edu/afirm-modules/" },
  emotions: { label: "Printable tools for feelings and behavior", source: "National Center for Pyramid Model Innovations", url: "https://www.challengingbehavior.org/resources/" },
  startHere: { label: "Start Here: a guide for parents of autistic kids", source: "Autistic Self Advocacy Network", url: "https://autisticadvocacy.org/book/start-here/" },
} satisfies Record<string, ResourceLink>;

type LinkKey = keyof typeof LINKS;

const PROFESSIONAL_LINKS: Partial<Record<string, LinkKey[]>> = {
  PROF_001: ["asha", "speech"],
  PROF_002: ["asha", "aac"],
  PROF_003: ["asha", "speech"],
  PROF_004: ["ot", "pediatrician"],
  PROF_005: ["ot", "sensoryTherapy"],
  PROF_006: ["ot", "pediatrician"],
  PROF_007: ["asha", "ot"],
  PROF_008: ["pediatrician", "sleep"],
  PROF_009: ["psychologist"],
  PROF_010: ["psychologist", "emotions"],
  PROF_011: ["bcba", "startHere"],
  PROF_012: ["psychologist"],
  PROF_013: ["psychiatrist"],
  PROF_014: ["pediatrician", "familyVoices"],
  PROF_015: ["pediatrician", "familyVoices"],
  PROF_016: ["earlyIntervention", "parentCenter"],
  PROF_017: ["schoolEvaluation", "iep", "parentCenter"],
  PROF_018: ["iep", "parentCenter"],
  PROF_019: ["iep", "parentCenter"],
  PROF_020: ["dietitian"],
  PROF_021: ["pt"],
  PROF_022: ["parentCenter", "familyVoices"],
  PROF_023: ["familyVoices", "local211"],
};

// First match wins, so specific topics come before general ones
const TOPIC_LINKS: [RegExp, LinkKey[]][] = [
  [/self-injury|aggression|safety plan/i, ["crisis", "pediatrician", "emotions"]],
  [/\baac\b|picture|core words|yes\/no|choice board|communication board/i, ["aac", "asha"]],
  [/hearing/i, ["hearing", "asha"]],
  [/vision|developmental pediatric|multidisciplinary|adhd/i, ["pediatrician", "familyVoices"]],
  [/autism/i, ["autism", "startHere", "pediatrician"]],
  [/school|psychoeducational|executive/i, ["schoolEvaluation", "iep", "parentCenter"]],
  [/sleep|bedtime/i, ["sleep", "pediatrician"]],
  [/feeding|food|mealtime/i, ["asha", "dietitian", "pediatrician"]],
  [/anxiety/i, ["psychologist", "pediatrician"]],
  [/care plan|care team|caregiver|parent training/i, ["parentCenter", "familyVoices"]],
  [/speech|language|communicat/i, ["speech", "asha"]],
  [/occupational|sensory|noise|weighted|compression|heavy work|deep pressure|chew|texture|clothing|sunglasses|movement break/i, ["sensory", "ot"]],
];

const DOMAIN_LINKS: Partial<Record<string, LinkKey[]>> = {
  Communication: ["speech", "practices"],
  "Social Interaction": ["practices", "startHere"],
  "Repetitive Behaviors": ["practices", "startHere"],
  "Sensory Processing": ["sensory", "ot"],
  "Emotional Regulation": ["emotions", "practices"],
  "Daily Function": ["routines", "practices"],
};

const FALLBACK_LINKS: LinkKey[] = ["practices", "parentCenter"];

function linkKeys(resource: Resource): LinkKey[] {
  const professional = PROFESSIONAL_LINKS[resource.id];
  if (professional) return professional;
  const topic = TOPIC_LINKS.find(([pattern]) => pattern.test(resource.title));
  if (topic) return topic[1];
  const domain = Object.keys(resource.domainUnlocks ?? {}).find((d) => DOMAIN_LINKS[d]);
  return (domain && DOMAIN_LINKS[domain]) || FALLBACK_LINKS;
}

export function getResourceLinks(resource: Resource): ResourceLink[] {
  return linkKeys(resource).map((key) => LINKS[key]);
}

const SCHOOL_PROFESSIONALS = new Set(["PROF_017", "PROF_018", "PROF_019"]);

/** Steps for getting an appointment; null for things a family can do at home. */
export function getLocalHelp(resource: Resource): string[] | null {
  if (resource.type !== "Professional" && resource.type !== "Assessment") return null;
  if (SCHOOL_PROFESSIONALS.has(resource.id) || /school/i.test(resource.title)) {
    return [
      "Email your public school or district and ask for a special education evaluation in writing. It's free.",
      "Keep a copy with the date you sent it.",
      "Your state's Parent Center can explain your rights and help you prepare, also for free.",
    ];
  }
  return [
    "Ask your child's doctor for a referral. Many insurance plans need one.",
    "Call the number on your insurance card and ask which providers are covered and taking new patients.",
    "Under 3? Contact early intervention. Age 3 or older? Ask your public school. Both offer free evaluations, with no doctor's referral needed.",
  ];
}
