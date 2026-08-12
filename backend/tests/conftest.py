import pytest


@pytest.fixture
def universal_answers():
    """Minimal universal-phase answers covering all scoreable categories."""
    return {
        "responds_to_name": "Sometimes",
        "communicates_needs": "Gestures or pointing",
        "simple_instructions": "Often",
        "back_and_forth": "Rarely",
        "eye_contact": "Sometimes",
        "points_to_share": "Rarely",
        "interest_children": "Sometimes",
        "repetitive_behaviors": "Often",
        "routine_change": "Almost always",
        "frequent_meltdowns": "Often",
        "sensory_sensitivity": "Often",
        "sensory_seeking": "Sometimes",
        "overwhelmed_busy": "Often",
        "sleep": "Rarely",
        "transitions": "Rarely",
        "emotional_regulation": "Sometimes",
    }
