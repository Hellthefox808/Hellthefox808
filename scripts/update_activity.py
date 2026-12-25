#!/usr/bin/env python3
"""
Automated GitHub Profile Activity Stream Generator
===================================================
Fetches public GitHub events for Hellthefox808, parses the latest commit
and repository activity, and updates the designated activity block in README.md.

Standard Library Only — Zero External Dependencies.
"""

import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

# Configure standard streams for UTF-8 compatibility
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

USERNAME = "Hellthefox808"
API_URL = f"https://api.github.com/users/{USERNAME}/events/public"

START_MARKER = "<!-- LATEST_ACTIVITY:START -->"
END_MARKER = "<!-- LATEST_ACTIVITY:END -->"

# Event type emoji and label mapping
EVENT_MAP = {
    "PushEvent": ("🚀", "Push"),
    "CreateEvent": ("✨", "Create"),
    "WatchEvent": ("⭐", "Star"),
    "ForkEvent": ("🍴", "Fork"),
    "PullRequestEvent": ("🔀", "Pull Request"),
    "IssuesEvent": ("📋", "Issue"),
    "IssueCommentEvent": ("💬", "Comment"),
    "ReleaseEvent": ("🏷️", "Release"),
    "PublicEvent": ("🌐", "Public"),
}


def fetch_events() -> list:
    """Fetch public events from GitHub REST API with SRE rate-limit telemetry and offline graceful fallback."""
    headers = {
        "User-Agent": f"Antigravity-Activity-Updater ({USERNAME})",
        "Accept": "application/vnd.github.v3+json",
    }

    # Authenticate via environment token if present in CI/CD runner
    token = os.getenv("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
        print("[AUTH] Using GITHUB_TOKEN authentication (High-Quota Mode).")
    else:
        print("[AUTH] Anonymous execution mode (Standard 60 req/hr Quota).")

    try:
        req = urllib.request.Request(API_URL, headers=headers)
        with urllib.request.urlopen(req, timeout=8) as resp:
            # Observability & Rate-Limit Telemetry
            limit = resp.headers.get("X-RateLimit-Limit", "Unknown")
            remaining = resp.headers.get("X-RateLimit-Remaining", "Unknown")
            reset_ts = resp.headers.get("X-RateLimit-Reset", "")
            reset_time = ""
            if reset_ts and reset_ts.isdigit():
                try:
                    reset_time = datetime.fromtimestamp(int(reset_ts), timezone.utc).strftime("%H:%M:%S UTC")
                except Exception:
                    pass

            print(f"[METRIC] GitHub API Quota: {remaining}/{limit} remaining. Reset window: {reset_time or 'N/A'}")

            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                print(f"[INFO] Ingested {len(payload)} raw events from GitHub REST API.")
                return payload
            else:
                print(f"[WARN] Non-200 HTTP response received: {resp.status}")
    except urllib.error.HTTPError as http_err:
        if http_err.code == 403 and "rate limit" in str(http_err).lower():
            print(f"[ERROR] [CLASSIFICATION: RATE_LIMITED] Rate limit exceeded on GitHub API: {http_err}")
        else:
            print(f"[ERROR] [CLASSIFICATION: HTTP_ERROR] HTTP exception: {http_err}")
    except urllib.error.URLError as url_err:
        print(f"[WARN] [CLASSIFICATION: NETWORK_UNAVAILABLE] Offline or network failure: {url_err}")
    except Exception as ex:
        print(f"[WARN] [CLASSIFICATION: UNKNOWN_EXCEPTION] Unexpected error fetching live events: {ex}")

    print("[RESILIENCE] Keeping the previous public activity snapshot.")
    return []


def format_event_details(event: dict) -> tuple[str, str, str, str]:
    """Parse an event dictionary into (date, badge, repo_markdown, details)."""
    created_at = event.get("created_at", "")
    try:
        dt = datetime.strptime(created_at, "%Y-%m-%dT%H:%M:%SZ")
        date_str = dt.strftime("%Y-%m-%d")
    except Exception:
        date_str = created_at[:10] if created_at else "Recent"

    event_type = event.get("type", "Event")
    emoji, label = EVENT_MAP.get(event_type, ("⚡", event_type.replace("Event", "")))
    action_str = f"{emoji} `{label}`"

    repo_full_name = event.get("repo", {}).get("name", "")
    repo_short_name = repo_full_name.split("/")[-1] if "/" in repo_full_name else repo_full_name
    repo_link = f"[{repo_short_name}](https://github.com/{repo_full_name})"

    # Only publish fixed labels and validated identifiers. Event titles, branch
    # names and commit messages can contain arbitrary Markdown.
    payload = event.get("payload") or {}
    details = {
        "PushEvent": "Pushed commits",
        "CreateEvent": "Created a branch or tag",
        "WatchEvent": "Starred repository",
        "ForkEvent": "Forked repository",
        "PullRequestEvent": "Updated a pull request",
        "IssuesEvent": "Updated an issue",
        "IssueCommentEvent": "Commented on an issue or pull request",
        "ReleaseEvent": "Published a release",
        "PublicEvent": "Made the repository public",
    }.get(event_type, "Public activity")
    if event_type in ("IssuesEvent", "PullRequestEvent"):
        number = payload.get("number") or (payload.get("issue") or {}).get("number")
        if isinstance(number, int) and number > 0:
            details += f" #{number}"

    return date_str, action_str, repo_link, details


def generate_markdown_table(events: list) -> str:
    """Generate Markdown activity table from event list."""
    rows = []
    seen = set()

    for event in events:
        if len(rows) >= 5:
            break
        repo_name = event.get("repo", {}).get("name", "")
        etype = event.get("type", "")
        if etype not in EVENT_MAP or not re.fullmatch(r"[\w.-]+/[\w.-]+", repo_name):
            continue
        owner, repo = repo_name.split("/", 1)
        if owner in (".", "..") or repo in (".", ".."):
            continue
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", event.get("created_at", "")):
            continue
        key = (repo_name, etype)

        # De-duplicate consecutive events on same repo
        if key in seen and etype == "PushEvent":
            continue
        seen.add(key)

        date_str, action_str, repo_link, details = format_event_details(event)
        rows.append(f"| `{date_str}` | {action_str} | {repo_link} | {details} |")

    if not rows:
        return ""

    header = (
        "| Date | Event | Repository | Details |\n"
        "|---|---|---|---|\n"
    )
    return header + "\n".join(rows)


def update_file(file_path: Path, new_table: str) -> bool:
    """Update target markdown file between START and END markers."""
    if not file_path.exists():
        print(f"[ERR] File not found: {file_path}")
        return False

    content = file_path.read_text(encoding="utf-8")
    pattern = re.compile(
        re.escape(START_MARKER) + r"[\s\S]*?" + re.escape(END_MARKER)
    )

    if not pattern.search(content):
        print(f"[WARN] Markers not found in {file_path.name}")
        return False

    replacement = f"{START_MARKER}\n\n{new_table}\n\n{END_MARKER}"
    updated = pattern.sub(lambda match: replacement, content)

    if updated != content:
        file_path.write_text(updated, encoding="utf-8")
        print(f"[SUCCESS] Updated {file_path.name} with live activity telemetry.")
        return True
    else:
        print(f"[INFO] No changes needed in {file_path.name}.")
        return False


def main():
    root = Path(__file__).resolve().parent.parent
    events = fetch_events()
    table = generate_markdown_table(events)

    if table:
        update_file(root / "README.md", table)
    return 0


if __name__ == "__main__":
    sys.exit(main())
