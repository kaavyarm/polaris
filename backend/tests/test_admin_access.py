from app.config import Settings


def test_no_admins_by_default(monkeypatch):
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    assert Settings(_env_file=None).admin_email_set == set()


def test_admin_emails_are_split_and_normalised():
    settings = Settings(_env_file=None, admin_emails=" A@Example.com, b@example.com ,,")
    assert settings.admin_email_set == {"a@example.com", "b@example.com"}
