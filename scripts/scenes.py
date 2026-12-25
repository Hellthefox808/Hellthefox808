"""One set of parametric scenes for the profile's SVG, GIF and PNG exports."""

from math import cos, sin, tau
from pathlib import Path
from random import Random
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
HEIGHTS = dict(hero=380, expertise=540, architecture=480, projects=580, storyline=520, footer=220)
GREEN, CYAN, LILAC, WHITE = "#00FF88", "#00D9FF", "#b5a2ff", "#f5f7fa"
DURATION = 4
FPS = 18

DESCRIPTIONS = {
    "hero": "Ravi Ranjan Singh, software engineer in Ranchi, with a rotating 4D tesseract projection.",
    "expertise": "Product interfaces, APIs and data, applied AI, and cloud delivery with a twisted torus.",
    "architecture": "Offline capture, queueing, and reconnect retries illustrated with layered offset planes.",
    "projects": "Selected projects across cadet tools, disaster coordination, education, emissions, and travel.",
    "storyline": "Learning milestones across NCC, BSNL, Sarala Birla University, and PravRaha.",
    "footer": "Ravi Ranjan Singh signature banner with a smooth wave animation.",
}

PANELS = {
    "expertise": ("01   /   ENGINEERING", "What I build", [
        ("Product interfaces", "React  /  Next.js  /  TypeScript"),
        ("APIs and data", "Node.js  /  FastAPI  /  PostgreSQL"),
        ("Applied AI", "Retrieval  /  tool use  /  evaluation"),
        ("Cloud delivery", "Docker  /  GitHub Actions  /  AWS"),
    ]),
    "architecture": ("02   /   SHIVI-D", "When the network drops", [
        ("Capture", "Record the incident on the device."),
        ("Queue", "Keep the report available offline."),
        ("Reconnect", "Retry delivery when the link returns."),
    ]),
    "projects": ("03   /   SELECTED WORK", "From the field to the web", [
        ("NCC CRM", "Cadet enrolment and attendance"),
        ("ShiVi-D", "Offline incident reporting"),
        ("BhashaSetu AI", "Multilingual lesson preparation"),
        ("NTEIS", "Transport emissions prototype"),
        ("Travel Nest", "Stay search, pricing and booking"),
    ]),
    "storyline": ("04   /   FIELD NOTES", "Where I learned", [
        ("NCC", "Leading drills and mentoring cadets"),
        ("BSNL", "Tracing the path of a fibre connection"),
        ("Sarala Birla University", "Data science and cloud computing"),
        ("PravRaha", "Building tools for sales teams"),
    ]),
}


def save(relative_path, data):
    for base in (ROOT, ROOT / "motion-preview"):
        path = base / "assets" / relative_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def label(x, y, value, size, color=WHITE, weight=400, mono=False):
    font = "monospace" if mono else "Arial, Liberation Sans, sans-serif"
    spacing = 2 if mono else -size * 0.035
    return (f'<text x="{x}" y="{y}" fill="{color}" font-family="{font}" '
            f'font-size="{size}" font-weight="{weight}" letter-spacing="{spacing:.1f}">'
            f'{escape(value)}</text>')


def rotate(a, b, angle):
    return a * cos(angle) - b * sin(angle), a * sin(angle) + b * cos(angle)


def cube(phase):
    """Rotate the 16 signed corners in two 4D planes before camera projection."""
    points = []
    for i in range(16):
        x, y, z, w = (1 if i & bit else -1 for bit in (1, 2, 4, 8))
        x, w = rotate(x, w, 0.16 + tau * phase)
        y, w = rotate(y, w, 0.14 * cos(tau * phase))
        x, z = rotate(x, z, 0.64)
        y, z = rotate(y, z, 0.42)
        scale = 68 / (1 - w / 3.8 - z / 7)
        points.append(f"{x * scale:.1f},{y * scale:.1f}")
    return points


def shape_paths(name, phase):
    if name == "hero":
        points = cube(phase)
        for start in (0, 8):
            # Two cubes, each with front/back faces and four connecting edges.
            for face in (start, start + 4):
                yield "M" + "L".join(points[face + k] for k in (0, 1, 3, 2)) + "Z"
            yield "".join(f"M{points[i]}L{points[i+4]}" for i in range(start, start + 4))
        yield "".join(f"M{points[i]}L{points[i+8]}" for i in range(8))
        yield "".join(f"M{pt}h0.1" for pt in points)
    elif name == "architecture":
        for i in range(4):
            lift = 11 * sin(tau * phase - i * 0.78)
            yield f"M0,{lift+68*i-174:.1f}l165,72 -165,72 -165,-72Z"
    elif name == "footer":
        for row in range(13):
            y = -6 + row * 6.5
            height = 36 * sin(tau * phase + row * 0.24)
            yield f"M-252,{y:.1f}q108,{height:.1f} 240,-16t250,-14"
    else:
        # Stacked cross-sections of a twisted ring, a globe and a spiral.
        count = 10 if name == "projects" else 24
        for i in range(count):
            if name == "expertise":
                angle = tau * i / count
                x, y = 106 * cos(angle), 87 * sin(angle)
                tilt = angle + 0.4 * sin(tau * phase + 3 * angle)
                rx, ry = 62, 37
            elif name == "projects":
                # Keep amplitude below half-spacing so antipodal silhouettes never collide or strobe.
                meridian = (i + 0.25) * tau / (2 * count)
                x, y = 0, 0
                tilt = -0.36 + 0.12 * cos(tau * phase)
                rx, ry = 154 * cos(meridian + 0.065 * sin(tau * phase)), 154
            else:
                angle = tau * i / count
                x, y = 56 * sin(angle + phase * tau), i * 12 - 138
                tilt = 0.2 * cos(2 * angle + tau * phase)
                rx, ry = 94, 27
            # Two cubic halves give smooth contours with a fixed command count.
            coords = []
            for u, v in [(1,0),(1,1.33),(-1,1.33),(-1,0),(-1,-1.33),(1,-1.33),(1,0)]:
                a, b = rotate(u * rx, v * ry, tilt)
                coords.append(f"{x+a:.1f},{y+b:.1f}")
            yield "M" + coords[0] + "C" + " ".join(coords[1:]) + "Z"


def animated_d(frames, index):
    values = ";".join(frame[index] for frame in frames)
    return f'<animate attributeName="d" dur="{DURATION}s" values="{values}" repeatCount="indefinite"/>'


def sculpture(name, phase, animated):
    samples = 48 if name == "hero" else 24
    frames = [list(shape_paths(name, phase))]
    if animated:
        frames.extend(list(shape_paths(name, i / samples)) for i in range(1, samples))
        frames.append(frames[0])
    parts = []
    # Soft atmospheric back-bloom without slow Gaussian blur filters.
    if name == "projects":
        parts.append('<circle r="158" fill="url(#coreGlow)" stroke="#00D9FF" stroke-opacity=".18" stroke-width="8"/>')
        parts.append('<circle r="154" fill="none" stroke="url(#light)" stroke-opacity=".42" stroke-width="1.2"/>')
    elif name in ("hero", "expertise", "storyline", "architecture"):
        radius = {"hero": 146, "expertise": 168, "storyline": 176, "architecture": 182}[name]
        parts.append(f'<circle r="{radius}" fill="url(#coreGlow)"/>')
    if name == "architecture":
        # Vertical sync conduit tying Capture -> Queue -> Reconnect visually.
        parts.append('<line x1="0" y1="-152" x2="0" y2="152" stroke="#00D9FF" stroke-opacity=".35" stroke-width="1.4" stroke-dasharray="4 5"/>')
        for idx, offset in enumerate((0.0, 0.33, 0.66)):
            y_pos = 148 - 296 * ((phase + offset) % 1.0)
            col = (GREEN, CYAN, LILAC)[idx]
            pulse = (f'<animate attributeName="cy" dur="{DURATION}s" values="148;-148" begin="{-offset*DURATION:.2f}s" repeatCount="indefinite"/>'
                     f'<animate attributeName="opacity" dur="{DURATION}s" values="0;0.92;0.92;0" keyTimes="0;0.14;0.86;1" begin="{-offset*DURATION:.2f}s" repeatCount="indefinite"/>'
                     if animated else "")
            parts.append(f'<circle cx="0" cy="{y_pos:.1f}" r="3.6" fill="{col}" opacity=".9">{pulse}</circle>')
    for i, path in enumerate(frames[0]):
        color, fill, width, opacity = "url(#light)", "none", 1.8, 1.0
        if name == "hero":
            color = (CYAN, LILAC, CYAN, GREEN, CYAN, GREEN, WHITE, WHITE)[i]
            fill = "url(#glass)" if path.endswith("Z") else "none"
            width = 7 if i == 7 else 2.2
            # Layered bloom stroke underneath crisp wireframe edges (no blur filter cost).
            if i < 7:
                glow_anim = animated_d(frames, i) if animated else ""
                parts.append(f'<path d="{path}" fill="none" stroke="{color}" stroke-width="6.5" '
                             f'stroke-opacity=".14" stroke-linejoin="round" stroke-linecap="round">{glow_anim}</path>')
        elif name == "architecture":
            fill = "url(#glass)"
            opacity = 0.84 + 0.05 * i
            glow_anim = animated_d(frames, i) if animated else ""
            parts.append(f'<path d="{path}" fill="none" stroke="url(#light)" stroke-width="5.5" '
                         f'stroke-opacity=".13" stroke-linejoin="round">{glow_anim}</path>')
        elif name == "footer":
            color = "url(#waveLight)"
            dist = abs(i - 6) / 6.0
            opacity = 0.96 - dist * 0.62
            width = 2.1 - dist * 0.7
            if i == 6:
                glow_anim = animated_d(frames, i) if animated else ""
                parts.append(f'<path d="{path}" fill="none" stroke="url(#waveLight)" stroke-width="7.5" '
                             f'stroke-opacity=".16" stroke-linecap="round">{glow_anim}</path>')
        elif name == "storyline":
            opacity = 0.48 + 0.50 * (0.5 + 0.5 * sin(tau * i / len(frames[0])))
            width = 1.65
        elif name == "expertise":
            opacity = 0.58 + 0.36 * (0.5 + 0.5 * cos(tau * i / len(frames[0])))
            width = 1.65
        elif name == "projects":
            opacity = 0.82
            width = 1.75
        animation = animated_d(frames, i) if animated else ""
        parts.append(f'<path d="{path}" fill="{fill}" stroke="{color}" stroke-width="{width:.2f}" '
                     f'stroke-opacity="{opacity:.2f}" stroke-linejoin="round" stroke-linecap="round">{animation}</path>')
    return "\n".join(parts)


def scene(name, phase=0, animated=False):
    h = HEIGHTS[name]
    heading = {"hero": "Ravi Ranjan Singh", "footer": "It's all about to create."}.get(name)
    if not heading:
        heading = PANELS[name][1]
    desc = DESCRIPTIONS[name]
    wave_grad = (f'\n  <linearGradient id="waveLight" x1="0" x2="1" y1=".5" y2=".5">'
                 f'\n    <stop stop-color="{GREEN}"/><stop offset=".5" stop-color="{CYAN}"/>'
                 f'<stop offset="1" stop-color="{LILAC}"/>\n  </linearGradient>') if name == "footer" else ""
    parts = [f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="{h}" viewBox="0 0 1200 {h}" role="img" aria-labelledby="{name}Title {name}Desc">
<title id="{name}Title">{escape(heading)}</title>
<desc id="{name}Desc">{escape(desc)}</desc>
<defs>
  <radialGradient id="sky" cx="78%" cy="45%" r="71%">
    <stop stop-color="#123452"/><stop offset=".43" stop-color="#091928"/><stop offset="1" stop-color="#05080B"/>
  </radialGradient>
  <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
    <stop stop-color="#00D9FF" stop-opacity=".17"/><stop offset=".55" stop-color="#8B5CF6" stop-opacity=".08"/>
    <stop offset="1" stop-color="#05080B" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="light" x1="0" x2="1" y1="0" y2=".7">
    <stop stop-color="{GREEN}"/><stop offset=".52" stop-color="{CYAN}"/><stop offset="1" stop-color="{LILAC}"/>
  </linearGradient>{wave_grad}
  <linearGradient id="glass" x1="0" y1="0" x2=".8" y2="1">
    <stop stop-color="#69ffe5" stop-opacity=".36"/><stop offset=".57" stop-color="#0a3555" stop-opacity=".28"/>
    <stop offset="1" stop-color="#8B5CF6" stop-opacity=".54"/>
  </linearGradient>
  <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse">
    <circle cx="1" cy="1" r="1" fill="#acc4e1" opacity=".14"/>
  </pattern>
</defs>
<rect width="1200" height="{h}" rx="22" fill="url(#sky)"/>
<rect width="1200" height="{h}" rx="22" fill="url(#grid)"/>
<rect x="0.75" y="0.75" width="1198.5" height="{h-1.5:.1f}" rx="21.25" fill="none" stroke="url(#light)" stroke-opacity=".22" stroke-width="1.2"/>''']
    rng = Random(808)
    for _ in range(80):
        x, y = rng.randrange(645, 1180), rng.randrange(18, h - 18)
        parts.append(f'<circle cx="{x}" cy="{y}" r="{rng.choice([1, 1, 1.5, 2])}" fill="#a7e9ff" opacity=".46"/>')
    if name == "hero":
        parts.extend([
            label(58, 75, "RANCHI, INDIA    /    @HELLTHEFOX808", 17, GREEN, 600, True),
            label(54, 176, heading, 78, WHITE, 700),
            label(58, 234, "Software engineering  ·  AI systems  ·  Cloud", 31, "#bfdaee"),
            label(58, 318, "B.TECH CSE   /   2023 — 2027", 17, CYAN, 600, True),
        ])
    elif name == "footer":
        parts.extend([label(54, 102, heading, 54, WHITE, 700),
                      label(58, 156, "RAVI RANJAN SINGH", 20, GREEN, 600, True)])
    else:
        eyebrow, heading, rows = PANELS[name]
        parts.extend([label(58, 61, eyebrow, 17, GREEN, 600, True),
                      label(56, 127, heading, 53, WHITE, 700)])
        for i, (title, text) in enumerate(rows):
            y = 188 + i * ((h - 175) // len(rows))
            parts.extend([label(58, y, f"0{i+1}", 17, CYAN, 700, True),
                          label(117, y, title, 29, WHITE, 600),
                          label(117, y + 31, text, 23, "#b9ccde")])
    parts.append(f'<g transform="translate(922 {h//2 + (12 if name == "hero" else 0)})">')
    if name != "footer":
        for idx, angle in enumerate((-19, 24)):
            parts.append(f'<g transform="rotate({angle})"><ellipse rx="230" ry="89" fill="none" stroke="#92deff" stroke-opacity=".32"/>')
            start = angle * 2
            degrees = start + phase * 360 * (1 if idx == 0 else -1)
            end = start + (360 if idx == 0 else -360)
            parts.append(f'<g transform="scale(230 89)"><g transform="rotate({degrees})">')
            if animated:
                parts.append(f'<animateTransform attributeName="transform" type="rotate" from="{start}" to="{end}" dur="{DURATION}s" repeatCount="indefinite"/>')
            parts.append('<circle cx="1" r=".056" fill="#00E5FF" opacity=".24"/>'
                         '<circle cx="1" r=".028" fill="#adffee"/></g></g></g>')
    parts.extend([sculpture(name, phase, animated), "</g>", "</svg>"])
    return "\n".join(parts) + "\n"


def write_vectors(name):
    save(f"{name}.svg", scene(name).encode())
    save(f"motion/{name}-motion.svg", scene(name, animated=True).encode())


if __name__ == "__main__":
    for name in HEIGHTS:
        write_vectors(name)
