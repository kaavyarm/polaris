import type { Domain } from "../types/domain";

/**
 * Maps Polaris support domains to published clinical instruments that informed them.
 * Polaris does NOT administer or score any of these instruments.
 * This data is displayed in the responsible design context only.
 */
export const DOMAIN_INSTRUMENTS: Record<Domain, { name: string; full: string }[]> = {
  "Communication": [
    { name: "ADOS-2", full: "Autism Diagnostic Observation Schedule, 2nd Ed." },
    { name: "SCQ", full: "Social Communication Questionnaire" },
    { name: "CELF-5", full: "Clinical Evaluation of Language Fundamentals, 5th Ed." },
    { name: "PLS-5", full: "Preschool Language Scales, 5th Ed." },
  ],
  "Social Interaction": [
    { name: "ADOS-2", full: "Autism Diagnostic Observation Schedule, 2nd Ed." },
    { name: "SRS-2", full: "Social Responsiveness Scale, 2nd Ed." },
    { name: "VABS-3", full: "Vineland Adaptive Behavior Scales, 3rd Ed." },
  ],
  "Repetitive Behaviors": [
    { name: "ADOS-2", full: "Autism Diagnostic Observation Schedule, 2nd Ed." },
    { name: "RBS-R", full: "Repetitive Behavior Scale-Revised" },
    { name: "ADI-R", full: "Autism Diagnostic Interview-Revised" },
  ],
  "Sensory Processing": [
    { name: "SPM-2", full: "Sensory Processing Measure, 2nd Ed." },
    { name: "SSP-2", full: "Short Sensory Profile, 2nd Ed." },
    { name: "Sensory Profile 2", full: "Sensory Profile 2 (Dunn)" },
  ],
  "Emotional Regulation": [
    { name: "CBCL", full: "Child Behavior Checklist (ASEBA)" },
    { name: "MASC-2", full: "Multidimensional Anxiety Scale for Children, 2nd Ed." },
    { name: "BRIEF-2", full: "Behavior Rating Inventory of Executive Function, 2nd Ed." },
  ],
  "Daily Function": [
    { name: "VABS-3", full: "Vineland Adaptive Behavior Scales, 3rd Ed." },
    { name: "ABAS-3", full: "Adaptive Behavior Assessment System, 3rd Ed." },
    { name: "WeeFIM", full: "Functional Independence Measure for Children" },
  ],
};
