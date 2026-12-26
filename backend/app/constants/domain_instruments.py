"""
Maps Polaris support domains to the published clinical instruments that informed them.
Used in documentation, the responsible design rationale, and the /admin/metrics context.
This mapping is informational — Polaris does NOT administer or score these instruments.
"""

DOMAIN_INSTRUMENTS: dict[str, list[dict]] = {
    "Communication": [
        {
            "name": "ADOS-2",
            "full": "Autism Diagnostic Observation Schedule, 2nd Edition",
            "publisher": "WPS",
        },
        {"name": "SCQ", "full": "Social Communication Questionnaire", "publisher": "WPS"},
        {
            "name": "CELF-5",
            "full": "Clinical Evaluation of Language Fundamentals, 5th Edition",
            "publisher": "Pearson",
        },
        {"name": "PLS-5", "full": "Preschool Language Scales, 5th Edition", "publisher": "Pearson"},
    ],
    "Social Interaction": [
        {
            "name": "ADOS-2",
            "full": "Autism Diagnostic Observation Schedule, 2nd Edition",
            "publisher": "WPS",
        },
        {"name": "SCQ", "full": "Social Communication Questionnaire", "publisher": "WPS"},
        {"name": "SRS-2", "full": "Social Responsiveness Scale, 2nd Edition", "publisher": "WPS"},
        {
            "name": "VABS-3",
            "full": "Vineland Adaptive Behavior Scales, 3rd Edition",
            "publisher": "Pearson",
        },
    ],
    "Repetitive Behaviors": [
        {
            "name": "ADOS-2",
            "full": "Autism Diagnostic Observation Schedule, 2nd Edition",
            "publisher": "WPS",
        },
        {
            "name": "RBS-R",
            "full": "Repetitive Behavior Scale-Revised",
            "publisher": "University of Oregon",
        },
        {"name": "ADI-R", "full": "Autism Diagnostic Interview-Revised", "publisher": "WPS"},
    ],
    "Sensory Processing": [
        {"name": "SPM-2", "full": "Sensory Processing Measure, 2nd Edition", "publisher": "WPS"},
        {"name": "SSP-2", "full": "Short Sensory Profile, 2nd Edition", "publisher": "Pearson"},
        {"name": "SensoryProfile-2", "full": "Sensory Profile 2", "publisher": "Pearson"},
    ],
    "Emotional Regulation": [
        {"name": "CBCL", "full": "Child Behavior Checklist (ASEBA)", "publisher": "ASEBA"},
        {
            "name": "MASC-2",
            "full": "Multidimensional Anxiety Scale for Children, 2nd Edition",
            "publisher": "MHS",
        },
        {
            "name": "BRIEF-2",
            "full": "Behavior Rating Inventory of Executive Function, 2nd Edition",
            "publisher": "PAR",
        },
        {"name": "Conners-3", "full": "Conners' Rating Scales, 3rd Edition", "publisher": "MHS"},
    ],
    "Daily Function": [
        {
            "name": "VABS-3",
            "full": "Vineland Adaptive Behavior Scales, 3rd Edition",
            "publisher": "Pearson",
        },
        {
            "name": "ABAS-3",
            "full": "Adaptive Behavior Assessment System, 3rd Edition",
            "publisher": "WPS",
        },
        {
            "name": "WeeFIM",
            "full": "Functional Independence Measure for Children",
            "publisher": "UB Foundation",
        },
    ],
}
