#!/usr/bin/env python3
"""
Self-Hosted Live GitHub Analytics SVG Generator
================================================
Generates local SVG snapshots
directly from the public GitHub REST API (Python standard library only).

Outputs (synchronized to motion-preview/assets/static/):
  - assets/static/github-stats.svg      (580x200)
  - assets/static/top-langs.svg         (580x200)
  - assets/static/activity-graph.svg    (1200x280)
  - assets/static/github-trophies.svg   (1200x195)

Replaces flaky third-party Vercel endpoints prone to HTTP 402/429/503 outages.
Preserves existing snapshots when an API request fails.
"""

import html
import json
import os
import shutil
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

USERNAME = "Hellthefox808"
ROOT = Path(__file__).resolve().parent.parent
STATIC_DIR = ROOT / "assets" / "static"
PREVIEW_STATIC_DIR = ROOT / "motion-preview" / "assets" / "static"
STATIC_DIR.mkdir(parents=True, exist_ok=True)
PREVIEW_STATIC_DIR.mkdir(parents=True, exist_ok=True)

LANG_COLORS = {
    "Python": "#00FF88",
    "TypeScript": "#00D9FF",
    "JavaScript": "#FFB84D",
    "Jupyter Notebook": "#8B5CF6",
    "Kotlin": "#C4B5FD",
    "Go": "#00DFA5",
    "EJS": "#38BDF8",
    "HTML": "#F472B6",
    "CSS": "#9875FF",
    "Rust": "#FB923C",
    "C++": "#60A5FA",
    "Java": "#FBBF24",
    "Shell": "#10B981",
}


def api_get(url: str) -> dict | list | None:
    headers = {
        "User-Agent": f"Antigravity-Analytics-Generator ({USERNAME})",
        "Accept": "application/vnd.github.v3+json",
    }
    token = os.getenv("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        print(f"[WARN] GitHub API request failed ({url}): {exc}")
    return None


def fetch_live_data() -> tuple[dict, list, list | None]:
    user = api_get(f"https://api.github.com/users/{USERNAME}") or {}
    repos: list = []
    if user:
        page = 1
        while True:
            batch = api_get(f"https://api.github.com/users/{USERNAME}/repos?per_page=100&page={page}")
            if not isinstance(batch, list):
                return {}, [], None
            repos.extend(batch)
            if len(batch) < 100:
                break
            page += 1
    events = api_get(f"https://api.github.com/users/{USERNAME}/events/public?per_page=100")
    if not isinstance(events, list):
        events = None
    return user, repos, events


def build_github_stats_svg(stats: dict) -> str:
    repos = stats["public_repos"]
    stars = stats["total_stars"]
    followers = stats["followers"]
    following = stats["following"]
    size_mb = stats["size_mb"]
    langs = stats["active_langs"]
    updated = html.escape(stats["updated_str"])

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="580" height="200" viewBox="0 0 580 200" role="img" aria-labelledby="gsTitle gsDesc">
  <title id="gsTitle">{USERNAME} — GitHub Telemetry Stats</title>
  <desc id="gsDesc">Self-hosted live GitHub repository metrics generated from the official REST API.</desc>
  <defs>
    <linearGradient id="gsBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#05080B" />
      <stop offset="100%" stop-color="#091318" />
    </linearGradient>
    <linearGradient id="gsLine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#00FF88" />
      <stop offset="100%" stop-color="#00D9FF" />
    </linearGradient>
  </defs>
  <rect width="580" height="200" rx="12" fill="url(#gsBg)" />
  <rect x="1" y="1" width="578" height="198" rx="11" fill="none" stroke="#00FF88" stroke-opacity="0.35" stroke-width="1.2" />
  <path d="M 14 26 L 14 14 L 26 14" fill="none" stroke="#00FF88" stroke-width="1.8" />
  <path d="M 566 14 L 566 26 M 554 14 L 566 14" fill="none" stroke="#00D9FF" stroke-width="1.8" />

  <text x="28" y="34" fill="#00FF88" font-family="'JetBrains Mono', Consolas, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">GITHUB TELEMETRY // @{USERNAME}</text>
  <text x="552" y="34" fill="#7E92A2" font-family="'JetBrains Mono', Consolas, monospace" font-size="8.5" text-anchor="end">SYNC: {updated}</text>
  <line x1="28" y1="44" x2="552" y2="44" stroke="url(#gsLine)" stroke-width="1.2" stroke-opacity="0.6" />

  <g font-family="'JetBrains Mono', Consolas, monospace">
    <rect x="28" y="58" width="166" height="58" rx="6" fill="#08161B" stroke="#00FF88" stroke-opacity="0.3" />
    <text x="42" y="80" fill="#7E92A2" font-size="8.5" letter-spacing="0.8">PUBLIC REPOS</text>
    <text x="42" y="104" fill="#F5F7FA" font-size="22" font-weight="800">{repos}</text>

    <rect x="207" y="58" width="166" height="58" rx="6" fill="#08161B" stroke="#00D9FF" stroke-opacity="0.3" />
    <text x="221" y="80" fill="#7E92A2" font-size="8.5" letter-spacing="0.8">TOTAL STARS</text>
    <text x="221" y="104" fill="#00D9FF" font-size="22" font-weight="800">{stars}</text>

    <rect x="386" y="58" width="166" height="58" rx="6" fill="#08161B" stroke="#8B5CF6" stroke-opacity="0.35" />
    <text x="400" y="80" fill="#7E92A2" font-size="8.5" letter-spacing="0.8">FOLLOWERS</text>
    <text x="400" y="104" fill="#C4B5FD" font-size="22" font-weight="800">{followers}</text>

    <rect x="28" y="128" width="166" height="54" rx="6" fill="#08161B" stroke="#00DFA5" stroke-opacity="0.28" />
    <text x="42" y="148" fill="#7E92A2" font-size="8.5" letter-spacing="0.8">FOLLOWING</text>
    <text x="42" y="170" fill="#00DFA5" font-size="18" font-weight="800">{following}</text>

    <rect x="207" y="128" width="166" height="54" rx="6" fill="#08161B" stroke="#00FF88" stroke-opacity="0.28" />
    <text x="221" y="148" fill="#7E92A2" font-size="8.5" letter-spacing="0.8">CODEBASE VOLUME</text>
    <text x="221" y="170" fill="#00FF88" font-size="18" font-weight="800">{size_mb:.1f} MB</text>

    <rect x="386" y="128" width="166" height="54" rx="6" fill="#08161B" stroke="#FFB84D" stroke-opacity="0.28" />
    <text x="400" y="148" fill="#7E92A2" font-size="8.5" letter-spacing="0.8">ACTIVE LANGS</text>
    <text x="400" y="170" fill="#FFB84D" font-size="18" font-weight="800">{langs}</text>
  </g>
</svg>
'''


def build_top_langs_svg(lang_counts: list[tuple[str, int]], updated_str: str) -> str:
    total = sum(c for _, c in lang_counts)
    bar_x, bar_y, bar_w, bar_h = 28, 60, 524, 14

    segments = []
    cur_x = float(bar_x)
    for idx, (lang, cnt) in enumerate(lang_counts):
        seg_w = (cnt / total) * bar_w
        if idx == len(lang_counts) - 1:
            seg_w = (bar_x + bar_w) - cur_x
        col = LANG_COLORS.get(lang, "#00FF88")
        segments.append(
            f'<rect x="{cur_x:.1f}" y="{bar_y}" width="{max(2.0, seg_w):.1f}" height="{bar_h}" fill="{col}" />'
        )
        cur_x += seg_w

    legend_items = []
    for idx, (lang, cnt) in enumerate(lang_counts[:8]):
        col_i = idx % 2
        row_i = idx // 2
        lx = 28 + col_i * 268
        ly = 98 + row_i * 23
        pct = (cnt / total) * 100.0
        col = LANG_COLORS.get(lang, "#00FF88")
        safe_lang = html.escape(lang)
        legend_items.append(
            f'<circle cx="{lx + 5}" cy="{ly - 4}" r="4.5" fill="{col}" />'
            f'<text x="{lx + 16}" y="{ly}" fill="#F5F7FA" font-size="10.5" font-weight="700">{safe_lang}</text>'
            f'<text x="{lx + 244}" y="{ly}" fill="{col}" font-size="10" font-weight="700" text-anchor="end">{cnt} ({pct:.1f}%)</text>'
        )

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="580" height="200" viewBox="0 0 580 200" role="img" aria-labelledby="tlTitle tlDesc">
  <title id="tlTitle">{USERNAME} — Repository Languages Distribution</title>
  <desc id="tlDesc">Live breakdown of primary programming languages across public repositories.</desc>
  <defs>
    <linearGradient id="tlBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#05080B" />
      <stop offset="100%" stop-color="#091318" />
    </linearGradient>
    <clipPath id="barClip">
      <rect x="{bar_x}" y="{bar_y}" width="{bar_w}" height="{bar_h}" rx="7" />
    </clipPath>
  </defs>
  <rect width="580" height="200" rx="12" fill="url(#tlBg)" />
  <rect x="1" y="1" width="578" height="198" rx="11" fill="none" stroke="#00D9FF" stroke-opacity="0.35" stroke-width="1.2" />
  <path d="M 14 26 L 14 14 L 26 14" fill="none" stroke="#00D9FF" stroke-width="1.8" />
  <path d="M 566 14 L 566 26 M 554 14 L 566 14" fill="none" stroke="#8B5CF6" stroke-width="1.8" />

  <text x="28" y="34" fill="#00D9FF" font-family="'JetBrains Mono', Consolas, monospace" font-size="11.5" font-weight="700" letter-spacing="1.2">LANGUAGE MATRIX // {total} LABELED REPOS</text>
  <text x="552" y="34" fill="#7E92A2" font-family="'JetBrains Mono', Consolas, monospace" font-size="8.5" text-anchor="end">SYNC: {html.escape(updated_str)}</text>
  <line x1="28" y1="44" x2="552" y2="44" stroke="#00D9FF" stroke-width="1.2" stroke-opacity="0.45" />

  <g clip-path="url(#barClip)">
    {"".join(segments)}
  </g>
  <g font-family="'JetBrains Mono', Consolas, monospace">
    {"".join(legend_items)}
  </g>
</svg>
'''


def build_activity_graph_svg(events: list, updated_str: str) -> str:
    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=29 - i) for i in range(30)]
    day_counts: Counter = Counter()
    for ev in events:
        ts = ev.get("created_at", "")
        if len(ts) >= 10:
            try:
                d = datetime.strptime(ts[:10], "%Y-%m-%d").date()
                if d in days:
                    day_counts[d] += 1
            except ValueError:
                pass

    counts = [day_counts.get(d, 0) for d in days]
    max_c = max(max(counts), 4)
    total_events = sum(counts)
    peak = max(counts)
    active_days = sum(1 for c in counts if c > 0)

    gx0, gy0, gw, gh = 68, 72, 1084, 156
    pts = []
    for i, c in enumerate(counts):
        x = gx0 + (i / 29.0) * gw
        y = gy0 + gh - (c / max_c) * gh
        pts.append((x, y, c, days[i]))

    line_d = "M " + " L ".join(f"{x:.1f},{y:.1f}" for x, y, _, _ in pts)
    area_d = f"{line_d} L {gx0 + gw:.1f},{gy0 + gh:.1f} L {gx0:.1f},{gy0 + gh:.1f} Z"

    h_grid = []
    for step in range(5):
        gy = gy0 + (step / 4.0) * gh
        val = int(round(max_c * (1 - step / 4.0)))
        h_grid.append(
            f'<line x1="{gx0}" y1="{gy:.1f}" x2="{gx0 + gw}" y2="{gy:.1f}" stroke="#00FF88" stroke-opacity="0.1" stroke-dasharray="4 4" />'
            f'<text x="{gx0 - 12}" y="{gy + 3.5:.1f}" fill="#7E92A2" font-size="9" text-anchor="end">{val}</text>'
        )

    x_labels = []
    for idx in [0, 5, 10, 15, 20, 25, 29]:
        x, _, _, d = pts[idx]
        x_labels.append(
            f'<text x="{x:.1f}" y="{gy0 + gh + 20}" fill="#7E92A2" font-size="8.5" text-anchor="middle">{d.strftime("%b %d")}</text>'
        )

    dots = []
    for x, y, c, _ in pts:
        if c > 0:
            dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.5" fill="#00D9FF" stroke="#05080B" stroke-width="1.2" />')

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="280" viewBox="0 0 1200 280" role="img" aria-labelledby="agTitle agDesc">
  <title id="agTitle">{USERNAME} — 30-Day Public GitHub Activity Velocity</title>
  <desc id="agDesc">Self-hosted rolling 30-day GitHub event velocity graph rendered directly from the GitHub REST API.</desc>
  <defs>
    <linearGradient id="agBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#05080B" />
      <stop offset="100%" stop-color="#081318" />
    </linearGradient>
    <linearGradient id="agArea" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#00FF88" stop-opacity="0.34" />
      <stop offset="70%" stop-color="#00D9FF" stop-opacity="0.10" />
      <stop offset="100%" stop-color="#05080B" stop-opacity="0.0" />
    </linearGradient>
    <linearGradient id="agLine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#00FF88" />
      <stop offset="55%" stop-color="#00D9FF" />
      <stop offset="100%" stop-color="#8B5CF6" />
    </linearGradient>
  </defs>
  <rect width="1200" height="280" rx="14" fill="url(#agBg)" />
  <rect x="1" y="1" width="1198" height="278" rx="13" fill="none" stroke="#00FF88" stroke-opacity="0.32" stroke-width="1.3" />
  <path d="M 16 32 L 16 16 L 32 16" fill="none" stroke="#00FF88" stroke-width="2" />
  <path d="M 1184 16 L 1184 32 M 1168 16 L 1184 16" fill="none" stroke="#00D9FF" stroke-width="2" />

  <text x="48" y="34" fill="#00FF88" font-family="'JetBrains Mono', Consolas, monospace" font-size="11.5" font-weight="700" letter-spacing="1.6">30-DAY WINDOW // UP TO 100 RECENT PUBLIC EVENTS</text>
  <text x="48" y="51" fill="#7E92A2" font-family="'JetBrains Mono', Consolas, monospace" font-size="9">TOTAL: <tspan fill="#F5F7FA" font-weight="700">{total_events} EVENTS</tspan>   ·   ACTIVE DAYS: <tspan fill="#00D9FF" font-weight="700">{active_days}/30</tspan>   ·   PEAK: <tspan fill="#00FF88" font-weight="700">{peak}/DAY</tspan></text>
  <text x="1152" y="34" fill="#7E92A2" font-family="'JetBrains Mono', Consolas, monospace" font-size="8.5" text-anchor="end">SELF-HOSTED · SYNC: {html.escape(updated_str)}</text>

  <g font-family="'JetBrains Mono', Consolas, monospace">
    {"".join(h_grid)}
    <path d="{area_d}" fill="url(#agArea)" />
    <path d="{line_d}" fill="none" stroke="url(#agLine)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
    {"".join(dots)}
    {"".join(x_labels)}
  </g>
</svg>
'''


def build_trophies_svg(stats: dict) -> str:
    items = [
        ("REPOSITORIES", f"{stats['public_repos']} PUBLIC", "PUBLIC CODEBASE", "#00FF88", "GITHUB"),
        ("STARS", f"{stats['total_stars']} STARS", "ACROSS REPOS", "#00D9FF", "PUBLIC"),
        ("REVOPS", "SHIVI-AI", "SAMPLE SALES DATA", "#B9A3FF", "PROJECT"),
        ("COURSEWORK", "AWS + CISCO", "CLOUD &amp; NETWORKS", "#00DFA5", "STUDY"),
        ("LEADERSHIP", "UNDER OFFICER", "PREV. SERGEANT · 19 JHR", "#FFB84D", "2019 SCHOOL"),
        ("HACKATHON", "NIT DELHI", "SEMI-FINALIST", "#C4B5FD", "NATIONAL"),
    ]
    cards = []
    for i, (label, big, sub, col, tag) in enumerate(items):
        x = 34 + i * 190
        cards.append(
            f'<g transform="translate({x}, 66)">'
            f'<rect width="176" height="106" rx="8" fill="#081419" stroke="{col}" stroke-opacity="0.55" stroke-width="1.2" />'
            f'<rect width="176" height="4" rx="2" fill="{col}" />'
            f'<text x="88" y="28" fill="{col}" font-size="8.5" font-weight="700" text-anchor="middle" letter-spacing="1.2">{label}</text>'
            f'<text x="88" y="60" fill="#F5F7FA" font-size="18" font-weight="900" text-anchor="middle">{big}</text>'
            f'<text x="88" y="79" fill="#AAB7C4" font-size="8.5" text-anchor="middle">{sub}</text>'
            f'<rect x="48" y="88" width="80" height="14" rx="3" fill="{col}" fill-opacity="0.14" />'
            f'<text x="88" y="98" fill="{col}" font-size="7.5" font-weight="700" text-anchor="middle" letter-spacing="0.8">{tag}</text>'
            f'</g>'
        )

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="195" viewBox="0 0 1200 195" role="img" aria-labelledby="trTitle trDesc">
  <title id="trTitle">{USERNAME} — Verified Engineering Milestones &amp; Achievements</title>
  <desc id="trDesc">Self-hosted milestone matrix replacing flaky third-party trophy widgets with verified GitHub and credential records.</desc>
  <defs>
    <linearGradient id="trBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#05080B" />
      <stop offset="100%" stop-color="#091318" />
    </linearGradient>
  </defs>
  <rect width="1200" height="195" rx="14" fill="url(#trBg)" />
  <rect x="1" y="1" width="1198" height="193" rx="13" fill="none" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="1.3" />
  <path d="M 16 32 L 16 16 L 32 16" fill="none" stroke="#00FF88" stroke-width="2" />
  <path d="M 1184 16 L 1184 32 M 1168 16 L 1184 16" fill="none" stroke="#8B5CF6" stroke-width="2" />
  <text x="600" y="34" fill="#00FF88" font-family="'JetBrains Mono', Consolas, monospace" font-size="11" font-weight="700" text-anchor="middle" letter-spacing="2">// PROJECTS &amp; MILESTONES //</text>
  <text x="600" y="51" fill="#7E92A2" font-family="'JetBrains Mono', Consolas, monospace" font-size="8.5" text-anchor="middle">PUBLIC PROFILE · SYNC: {html.escape(stats["updated_str"])}</text>
  <g font-family="'JetBrains Mono', Consolas, monospace">
    {"".join(cards)}
  </g>
</svg>
'''


def write_and_sync(filename: str, svg_text: str):
    ET.fromstring(svg_text)  # Guarantee valid XML before writing
    dst = STATIC_DIR / filename
    dst.write_text(svg_text, encoding="utf-8")
    shutil.copy2(dst, PREVIEW_STATIC_DIR / filename)
    print(f"[OK] {filename}: {len(svg_text)} bytes (validated & synced)")


def sync_analytics_fallback(svg_text: str):
    ET.fromstring(svg_text)
    for base in (ROOT / "assets", ROOT / "motion-preview" / "assets"):
        dst = base / "analytics-fallback.svg"
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(svg_text, encoding="utf-8")


def main() -> int:
    user, repos, events = fetch_live_data()
    updated_str = datetime.now(timezone.utc).strftime("%Y-%m-%d UTC")

    if user and repos and isinstance(user.get("public_repos"), int) and len(repos) == user["public_repos"]:
        public_repos = int(user.get("public_repos", len(repos)))
        total_stars = sum(int(r.get("stargazers_count", 0)) for r in repos)
        followers = int(user.get("followers", 0))
        following = int(user.get("following", 0))
        size_mb = sum(int(r.get("size", 0)) for r in repos) / 1024.0
        lang_counter = Counter(r.get("language") for r in repos if r.get("language"))
        lang_counts = lang_counter.most_common()
    else:
        print("[RESILIENCE] Offline/API unavailable — keeping existing analytics SVGs if present.")
        required = ["github-stats.svg", "top-langs.svg", "activity-graph.svg", "github-trophies.svg"]
        if all((STATIC_DIR / f).exists() for f in required):
            return 0
        print("No complete snapshot available. Retry with a working connection.")
        return 1

    stats = {
        "public_repos": public_repos,
        "total_stars": total_stars,
        "followers": followers,
        "following": following,
        "size_mb": size_mb,
        "active_langs": len(lang_counts),
        "updated_str": updated_str,
    }

    write_and_sync("github-stats.svg", build_github_stats_svg(stats))
    write_and_sync("top-langs.svg", build_top_langs_svg(lang_counts, updated_str))
    if events is not None:
        graph_svg = build_activity_graph_svg(events, updated_str)
        write_and_sync("activity-graph.svg", graph_svg)
        sync_analytics_fallback(graph_svg)
    write_and_sync("github-trophies.svg", build_trophies_svg(stats))
    return 0


if __name__ == "__main__":
    sys.exit(main())
