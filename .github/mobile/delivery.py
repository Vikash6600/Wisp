"""Verify a finished EAS APK and email the download link using Gmail."""
import json
import os
import re
import smtplib
import ssl
import sys
from email.headerregistry import Address
from email.message import EmailMessage
from html import escape
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID


def required(name):
    value = os.getenv(name, "").strip()
    if not value:
        raise ValueError(f"Missing GitHub configuration: {name}")
    return value


def owner():
    value = required("EXPO_OWNER")
    if not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise ValueError("EXPO_OWNER must be the Expo account name without @")
    return value


def https(value):
    if not value or any(c.isspace() or ord(c) < 32 for c in value):
        raise ValueError("Missing or malformed EAS link")
    url = urlsplit(value)
    if url.scheme != "https" or not url.hostname or url.username is not None:
        raise ValueError("Expected an HTTPS build link")
    return value


def finished_android(payload):
    builds = payload if isinstance(payload, list) else [payload]
    if len(builds) != 1:
        raise ValueError("Expected one Android build")
    build = builds[0]
    if build.get("platform") != "ANDROID" or build.get("status") != "FINISHED":
        raise ValueError("Android build did not finish successfully")
    artifacts = build.get("artifacts") or {}
    apk = https(artifacts.get("buildUrl") or artifacts.get("applicationArchiveUrl"))
    if urlsplit(apk).path.lower().endswith(".aab"):
        raise ValueError("Expected an installable APK, received an app bundle")
    page = build.get("buildDetailsUrl") or (
        f"https://expo.dev/accounts/{owner()}/projects/wisp-mobile/builds/{UUID(build['id'])}"
    )
    return apk, https(page)


def address(value):
    try:
        parsed = Address(addr_spec=value.strip())
        if parsed.username and parsed.domain:
            return parsed.addr_spec
    except ValueError:
        pass
    raise ValueError("Use plain email addresses separated by commas")


def send():
    if not all(os.getenv(k, "").strip() for k in ("MAIL_USERNAME", "MAIL_PASSWORD")):
        print("::warning::APK built. Email skipped because MAIL_USERNAME or MAIL_PASSWORD is missing.")
        return
    sender = address(required("MAIL_USERNAME"))
    recipients = os.getenv("NOTIFY_EMAIL", "").strip() or sender
    targets = list(dict.fromkeys(address(v) for v in recipients.split(",")))
    apk, page = https(required("APK_URL")), https(required("BUILD_URL"))
    pr = os.getenv("PR_NUMBER")
    target = f"PR #{pr}" if pr else required("GITHUB_REF_NAME")
    title = f"{target} — {os.getenv('PR_TITLE', '')}" if pr else target
    profile = required("PROFILE")
    message = EmailMessage()
    message["From"] = Address("Wisp Test Build", addr_spec=sender)
    message["To"] = ", ".join(targets)
    message["Subject"] = f"Wisp Test APK Ready — {target}"
    message.set_content(
        f"{title}\nProfile: {profile}\n\nDownload Test APK: {apk}\n\nExpo build page: {page}\n"
    )
    message.add_alternative(f"""
    <div style="font-family:sans-serif;max-width:560px;line-height:1.5;color:#1b1f23">
      <h2 style="color:#283b70">Wisp Test APK Ready</h2>
      <p><strong>Build target:</strong> {escape(title)}</p>
      <p><strong>Profile:</strong> {escape(profile)}</p>
      <p style="margin:20px 0">
        <a href="{escape(apk)}" style="background:#283b70;color:white;padding:12px 20px;
           border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">
          Download Test APK
        </a>
      </p>
      <p><a href="{escape(page)}">View Expo build page</a></p>
    </div>""", subtype="html")
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30, context=ssl.create_default_context()) as smtp:
        smtp.login(sender, required("MAIL_PASSWORD"))
        if smtp.send_message(message):
            raise RuntimeError("Gmail refused one or more recipients")


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "check":
        UUID(required("EAS_PROJECT_ID"))
        required("EXPO_TOKEN")
        owner()
    elif mode == "result":
        apk, page = finished_android(json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")))
        with open(required("GITHUB_OUTPUT"), "a", encoding="utf-8") as out:
            print(f"apk_url={apk}\nbuild_url={page}", file=out)
        with open(required("GITHUB_STEP_SUMMARY"), "a", encoding="utf-8") as summary:
            print(f"[View Wisp build on Expo]({page})", file=summary)
    elif mode == "send":
        try:
            send()
        except (OSError, smtplib.SMTPException) as error:
            sys.exit(f"Email failed ({type(error).__name__}). Check Gmail settings and retry the email job.")
    else:
        sys.exit("Unknown operation")
