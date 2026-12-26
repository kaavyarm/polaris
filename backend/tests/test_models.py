from sqlalchemy.orm import configure_mappers

import app.models  # noqa: F401 — registers every model


def test_model_relationships_are_valid():
    """SQLAlchemy only checks relationships on first use, so a bad one breaks every query."""
    configure_mappers()
