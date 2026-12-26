# Polaris — Responsible Design Rationale

## Core commitments

1. **No diagnostic claims.** Polaris never tells families what their child has or doesn't have. All output is framed as support suggestions, not clinical findings.
2. **Support levels, not severity scores.** Domain percentages are labelled "Lower / Moderate / Higher support need" — language that describes what kind of help might be useful, not how "bad" the situation is.
3. **Transparent provenance.** Every recommendation shows a "Recommended because…" string explaining which specific scores triggered it.
4. **Family-authored data.** All assessment responses come from the caregiver's observations, not from clinical evaluation. The system makes this explicit and cannot be mistaken for a clinician-administered instrument.
5. **Professional referral always present.** The Disclaimer component (`frontend/src/components/Disclaimer.jsx`) is rendered on every recommendation page, directing families to qualified professionals for medical and therapeutic decisions.

---

## Language guidelines

| Avoid | Use instead |
|---|---|
| "Your child has high severity in…" | "Your child may benefit from more support in…" |
| "Score: 35% (Severe)" | "Support level: Higher support need" |
| "This assessment diagnoses…" | "Based on your responses…" |
| "Clinical score" | "Support level indicator" |
| Severity (internal ranking) | domain_priority (renamed in v2.0.0) |

These conventions apply in UI copy, emails, and any exported reports.

---

## Domain-to-instrument mapping

Polaris's support domains are informed by — but do not replicate — published clinical instruments. The mapping is documented in `backend/app/constants/domain_instruments.py` and `frontend/src/data/domainInstruments.js`.

| Polaris domain | Informing instruments |
|---|---|
| Communication | ADOS-2, SCQ, CELF-5, PLS-5 |
| Social Interaction | ADOS-2, SCQ, SRS-2, VABS-3 |
| Repetitive Behaviors | ADOS-2, RBS-R, ADI-R |
| Sensory Processing | SPM-2, SSP-2, Sensory Profile 2 |
| Emotional Regulation | CBCL, MASC-2, BRIEF-2 |
| Daily Function | VABS-3, ABAS-3, WeeFIM |

**Important:** Polaris does not administer, score, or interpret any of these instruments. The mapping establishes construct validity for the domains — it does not create clinical equivalence.

---

## Data minimisation

- Age is collected as a bracket (e.g., "4–6"), not an exact date of birth.
- Diagnosis information is self-reported for filtering/personalisation only — it is not stored as a clinical record.
- Journal entries contain only family-authored free text and domain tags, not clinician notes.

- Journal suggestions are optional and off unless the operator sets a key. When a signed-in parent presses Suggest, only the text in that box goes to Anthropic's Claude API, never the name, age, diagnoses or account. The screen says so, asks for no names, and says it may be kept for up to 30 days. The parent reviews and edits every suggestion before saving.

---

## Consent and transparency

- Magic-link auth avoids storing passwords entirely.
- Families can restart at any time, clearing all local state.
- A consent screen explains what is collected and where it is kept, and must be accepted before the first question. Changing `CONSENT_VERSION` in `frontend/src/consent.js` asks everyone again.
- No tracking without explicit opt-in: PostHog only loads if the operator sets `VITE_POSTHOG_KEY` **and** the parent ticks the optional box on the consent screen.
- Families can delete their account from the profile page (`DELETE /auth/account`). This removes the user, children, assessments, journal, interactions and background task records. Database backups expire on their own schedule.

---

## Future obligations

- [ ] Provide data export (GDPR Article 20 portability)
- [ ] Localisation / cultural adaptation before expanding beyond English-speaking markets
- [ ] Independent review of question framing by a disability advocate or autistic self-advocate
