import logging

import resend

from app.config import settings

logger = logging.getLogger(__name__)


def _configured() -> bool:
    return bool(settings.resend_api_key)


def send_magic_link(email: str, token: str) -> None:
    if not _configured():
        logger.warning(
            "Resend not configured — magic link was NOT emailed to %s. "
            "Set RESEND_API_KEY to enable email delivery.",
            email,
        )
        return

    resend.api_key = settings.resend_api_key
    link = f"{settings.frontend_url}/auth/verify?token={token}"

    resend.Emails.send(
        {
            "from": settings.email_from,
            "to": email,
            "subject": "Your Polaris sign-in link",
            "html": _html(link),
            "text": _text(link),
        }
    )


def _text(link: str) -> str:
    return (
        f"Sign in to Polaris\n\n"
        f"Click the link below to sign in. It expires in 15 minutes.\n\n"
        f"{link}\n\n"
        f"If you didn't request this, you can safely ignore it.\n"
    )


def _html(link: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign in to Polaris</title>
</head>
<body style="margin:0;padding:0;background:#e8eaff;font-family:'Helvetica Neue',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#e8eaff;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:480px;background:#ffffff;border-radius:16px;
               box-shadow:0 2px 4px rgba(30,27,75,.06),0 10px 24px rgba(30,27,75,.10);
               padding:48px 40px;box-sizing:border-box;">
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <span style="font-size:36px;line-height:1;">🌟</span>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:12px;">
              <h1 style="margin:0;font-size:24px;font-weight:800;color:#1e1b4b;letter-spacing:-0.02em;">
                Sign in to Polaris
              </h1>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:32px;">
              <p style="margin:0;font-size:15px;color:#4b4680;line-height:1.6;">
                Click the button below to sign in.<br/>
                This link expires in <strong>15 minutes</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:32px;">
              <a href="{link}"
                 style="display:inline-block;background:#6366f1;color:#ffffff;text-decoration:none;
                        font-size:16px;font-weight:600;padding:14px 36px;border-radius:9999px;
                        box-shadow:0 2px 8px rgba(99,102,241,.30);">
                Sign in to Polaris
              </a>
            </td>
          </tr>
          <tr>
            <td align="center">
              <p style="margin:0;font-size:13px;color:#9490c0;line-height:1.5;">
                If you didn't request this email, you can safely ignore it.<br/>
                This link can only be used once.
              </p>
            </td>
          </tr>
        </table>
        <p style="margin-top:24px;font-size:12px;color:#9490c0;">
          Polaris &mdash; Support plans for neurodivergent children
        </p>
      </td>
    </tr>
  </table>
</body>
</html>"""
