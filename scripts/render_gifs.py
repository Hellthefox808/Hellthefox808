#!/usr/bin/env python3
"""
High-Fidelity 3D/4D Animated GIF Renderer
=========================================
Renders ALL 6 profile banners (hero, storyline, expertise, architecture, projects,
footer) using headless Chromium + HTML5 Canvas mathematical 4D projection:
  - Hero: TRUE rotating 4D Tesseract (8-cell) across XW/YW/ZW/XY planes with
    W-depth holographic coloring, dual tilted 3D orbital rings with front/back
    depth occlusion, volumetric parallax particle constellation, and specular
    typography light sweep.
  - Footer: Animated 3D perspective retro-cyber horizon grid scrolling toward
    the viewer with scanning telemetry pulse and holographic crest shimmer.
  - Storyline / Expertise / Architecture / Projects: Crisp real SVG vector
    backgrounds with deterministic animated data packets, pulsing nodes,
    scanning highlights, and breathing glow.

Uses a LOCKED GLOBAL 256-COLOR MEDIAN-CUT MASTER PALETTE per GIF (sampled from
composite key frames) with zero per-frame dithering flicker and optimal LZW size.
Also syncs regenerated assets into motion-preview/assets/.
"""

import base64
import http.server
import io
import json
import os
import shutil
import socketserver
import subprocess
import sys
import threading
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = PROJECT_ROOT / "assets"
ANIMATED_DIR = ASSETS_DIR / "animated"
PREVIEW_ASSETS_DIR = PROJECT_ROOT / "motion-preview" / "assets"
ANIMATED_DIR.mkdir(parents=True, exist_ok=True)


def find_browser() -> str | None:
    """Locate Google Chrome, Chromium, or Microsoft Edge across OS platforms."""
    env_override = os.getenv("CHROME_PATH") or os.getenv("BROWSER_PATH")
    if env_override and os.path.isfile(env_override):
        return env_override

    for candidate in ["google-chrome", "chromium", "chromium-browser", "chrome", "msedge"]:
        path = shutil.which(candidate)
        if path:
            return path

    if sys.platform == "win32":
        candidates = [
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        ]
    elif sys.platform == "darwin":
        candidates = [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ]
    else:
        candidates = [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/snap/bin/chromium",
        ]

    for p in candidates:
        if os.path.isfile(p):
            return p
    return None


CHROME_PATH = find_browser()
if not CHROME_PATH:
    print("[ERROR] No supported headless browser (Chrome/Chromium/Edge) found.")
    sys.exit(1)

current_frames: list[str] = []


class FrameReceiver(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        content_length = int(self.headers["Content-Length"])
        post_data = self.rfile.read(content_length)
        payload = json.loads(post_data.decode("utf-8"))
        if payload.get("reset"):
            current_frames.clear()
        current_frames.extend(payload.get("frames", []))
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"status":"ok"}')

    def translate_path(self, path):
        clean_path = path.split("?")[0].lstrip("/")
        return str(PROJECT_ROOT / clean_path)

    def log_message(self, format, *args):
        pass


socketserver.TCPServer.allow_reuse_address = True
try:
    server = socketserver.TCPServer(("127.0.0.1", 8999), FrameReceiver)
    PORT = 8999
except OSError:
    server = socketserver.TCPServer(("127.0.0.1", 0), FrameReceiver)
    PORT = server.server_address[1]

server_thread = threading.Thread(target=server.serve_forever, daemon=True)
server_thread.start()


def build_master_palette(rgb_frames: list[Image.Image], max_colors: int = 128) -> Image.Image:
    """Build a single locked Median-Cut palette from evenly sampled frames."""
    n = len(rgb_frames)
    sample_idxs = sorted(set([0, n // 4, n // 2, (3 * n) // 4, n - 1]))
    w, h = rgb_frames[0].size
    strip = Image.new("RGB", (w, h * len(sample_idxs)))
    for i, idx in enumerate(sample_idxs):
        strip.paste(rgb_frames[idx], (0, i * h))
    # Resize composite slightly so median-cut quantization is fast and crisp
    if strip.height > 1800:
        scale = 1800 / strip.height
        strip = strip.resize((max(1, int(w * scale)), 1800), Image.Resampling.BILINEAR)
    return strip.quantize(colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def render_gif_asset(svg_rel_path: str, gif_name: str, width: int, height: int,
                     num_frames: int, fps: int, overlay_js: str,
                     max_colors: int = 128, svg_mutator_js: str = ""):
    current_frames.clear()

    html_page = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: {width}px; height: {height}px; overflow: hidden; background: #05080B; }}
#c {{ display: block; width: {width}px; height: {height}px; }}
</style>
</head>
<body>
<canvas id="c" width="{width}" height="{height}"></canvas>
<script>
async function generate() {{
    try {{
        const res = await fetch('{svg_rel_path}');
        const svgText = await res.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(svgText, 'image/svg+xml');
        const svg = doc.documentElement;
        const canvas = document.getElementById('c');
        const ctx = canvas.getContext('2d');
        const total = {num_frames};

        const mutateSvg = {svg_mutator_js if svg_mutator_js else 'null'};
        const drawOverlay = {overlay_js};

        // Pre-rasterize static SVG once if no mutator is provided (massive speed boost!)
        let staticBg = null;
        if (!mutateSvg) {{
            const xml = new XMLSerializer().serializeToString(svg);
            const blob = new Blob([xml], {{type: 'image/svg+xml;charset=utf-8'}});
            const url = URL.createObjectURL(blob);
            staticBg = await new Promise((resolve, reject) => {{
                const img = new Image();
                img.onload = () => {{ URL.revokeObjectURL(url); resolve(img); }};
                img.onerror = reject;
                img.src = url;
            }});
        }}

        const batch = [];
        let first = true;
        for (let frame = 0; frame < total; frame++) {{
            const prog = frame / total;
            ctx.fillStyle = '#05080B';
            ctx.fillRect(0, 0, {width}, {height});

            if (mutateSvg) {{
                mutateSvg(svg, prog, frame, total);
                const xml = new XMLSerializer().serializeToString(svg);
                const blob = new Blob([xml], {{type: 'image/svg+xml;charset=utf-8'}});
                const url = URL.createObjectURL(blob);
                const img = await new Promise((resolve, reject) => {{
                    const im = new Image();
                    im.onload = () => {{ URL.revokeObjectURL(url); resolve(im); }};
                    im.onerror = reject;
                    im.src = url;
                }});
                ctx.drawImage(img, 0, 0, {width}, {height});
            }} else if (staticBg) {{
                ctx.drawImage(staticBg, 0, 0, {width}, {height});
            }}

            drawOverlay(ctx, {width}, {height}, prog, frame, total);
            batch.push(canvas.toDataURL('image/png').split(',')[1]);

            if (batch.length >= 12 || frame === total - 1) {{
                await fetch('/upload', {{
                    method: 'POST',
                    headers: {{'Content-Type': 'application/json'}},
                    body: JSON.stringify({{reset: first, frames: batch}})
                }});
                first = false;
                batch.length = 0;
            }}
        }}
    }} catch (err) {{
        console.error('GIF render error:', err);
    }} finally {{
        window.close();
    }}
}}
generate();
</script>
</body>
</html>"""

    temp_html = PROJECT_ROOT / f"_tmp_render_{gif_name}.html"
    temp_html.write_text(html_page, encoding="utf-8")
    try:
        url = f"http://127.0.0.1:{PORT}/_tmp_render_{gif_name}.html"
        cmd = [
            CHROME_PATH,
            "--headless=new",
            "--disable-gpu",
            f"--window-size={width},{height}",
            url,
        ]
        subprocess.run(cmd, capture_output=True, timeout=90)
    finally:
        if temp_html.exists():
            temp_html.unlink()

    if len(current_frames) != num_frames:
        raise RuntimeError(f"Expected {num_frames} frames for {gif_name}, got {len(current_frames)}")

    rgb_frames = []
    for b64 in current_frames:
        im = Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")
        rgb_frames.append(im)

    master = build_master_palette(rgb_frames, max_colors=max_colors)
    quant_frames = [
        im.quantize(palette=master, dither=Image.Dither.NONE)
        for im in rgb_frames
    ]

    out_path = ANIMATED_DIR / gif_name
    dur_ms = max(20, int(round(1000 / fps)))
    quant_frames[0].save(
        out_path,
        save_all=True,
        append_images=quant_frames[1:],
        duration=dur_ms,
        loop=0,
        optimize=True,
        disposal=1,
    )

    size_kb = out_path.stat().st_size / 1024
    print(f"[SUCCESS] {gif_name}: {width}x{height}, {len(quant_frames)}f @ {fps}fps, {max_colors}c -> {size_kb:.1f} KB")


# =============================================================================
# 1. HERO: TRUE 4D TESSERACT (8-CELL) + 3D OCCLUDED ORBITS + PARALLAX FIELD
# =============================================================================
hero_svg_mutator = """function(svg, prog) {
    // Hide the static flat isometric hexagon & rings inside rightStage so we draw true 4D!
    const stage = svg.querySelector('#rightStage');
    if (stage) {
        const orbitG = stage.querySelector('g[transform="translate(885, 195)"]');
        if (orbitG) {
            // Keep peripheral telemetry cards & hide only static cube/rings/conduits
            const hyper = orbitG.querySelector('#hypercubeCore');
            if (hyper) hyper.style.display = 'none';
            orbitG.querySelectorAll('ellipse').forEach(el => el.style.display = 'none');
            orbitG.querySelectorAll('g[transform^="rotate("]').forEach(el => el.style.display = 'none');
            orbitG.querySelectorAll('circle[cy="32"]').forEach(el => el.style.display = 'none');
        }
        const bgCloud = stage.querySelector('#bgParticleCloud');
        if (bgCloud) bgCloud.style.display = 'none';
    }
    // Pulse online status beacon
    const texts = svg.querySelectorAll('text');
    texts.forEach(t => {
        if (t.textContent && t.textContent.includes('ONLINE')) {
            t.setAttribute('opacity', (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(4 * Math.PI * prog))).toFixed(2));
        }
    });
}"""

hero_overlay_js = """function(ctx, W, H, prog) {
    const t = prog * Math.PI * 2;
    const cx = 885, cy = 195;

    // 1. Subtle holographic light pulse along header accent hairline (no boxy stripe behind text!)
    const lineY = 188;
    const lx = 50 + 520 * prog;
    const lg = ctx.createLinearGradient(lx - 70, lineY, lx + 70, lineY);
    lg.addColorStop(0, 'rgba(0,255,136,0)');
    lg.addColorStop(0.5, 'rgba(0,217,255,0.95)');
    lg.addColorStop(1, 'rgba(0,255,136,0)');
    ctx.save();
    ctx.globalAlpha = 0.85 * Math.sin(prog * Math.PI);
    ctx.fillStyle = lg;
    ctx.fillRect(lx - 70, lineY - 1, 140, 2.5);
    ctx.restore();

    // 2. Clip inside right viewport panel for clean 4D rendering
    ctx.save();
    ctx.beginPath();
    ctx.rect(622, 72, 526, 266);
    ctx.clip();

    // Volumetric 3D parallax particle constellation (deterministic seeded positions)
    const particles = [];
    for (let i = 0; i < 24; i++) {
        const s = i * 2.3999632;
        const z = 0.45 + 0.55 * ((i * 37 % 100) / 100);
        const rx = 225 * Math.sin(s * 1.7 + 0.4);
        const ry = 108 * Math.cos(s * 1.3 + 0.8);
        const px = cx + rx + Math.sin(t + i * 0.9) * 14 * z;
        const py = cy + ry + Math.cos(t + i * 1.1) * 9 * z;
        const col = i % 3 === 0 ? '#00FF88' : (i % 3 === 1 ? '#00D9FF' : '#8B5CF6');
        particles.push({x: px, y: py, z, col});
    }
    // Faint synaptic links
    ctx.lineWidth = 0.7;
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const d = Math.hypot(dx, dy);
            if (d < 92) {
                ctx.strokeStyle = `rgba(0,255,136,${(1 - d / 92) * 0.14})`;
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }
    }
    for (const p of particles) {
        ctx.fillStyle = p.col;
        ctx.globalAlpha = 0.25 + p.z * 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.0 + p.z * 1.4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Orbital ring definition (true 3D tilted ellipse with front/back occlusion!)
    function drawOrbit(rx, ry, tiltDeg, phaseOffset, color, frontPass) {
        const tilt = tiltDeg * Math.PI / 180;
        const ct = Math.cos(tilt), st = Math.sin(tilt);
        const steps = 64;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = frontPass ? 1.15 : 0.75;
        ctx.globalAlpha = frontPass ? 0.55 : 0.18;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const sinA = Math.sin(a);
            const isFront = sinA >= 0;
            if (isFront !== frontPass) { started = false; continue; }
            const ex = rx * Math.cos(a), ey = ry * sinA;
            const px = cx + ex * ct - ey * st;
            const py = cy + ex * st + ey * ct;
            if (!started) { ctx.moveTo(px, py); started = true; }
            else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Satellite with glowing comet trail
        const satA = t + phaseOffset;
        const satFront = Math.sin(satA) >= 0;
        if (satFront === frontPass) {
            for (let k = 8; k >= 1; k--) {
                const ta = satA - k * 0.08;
                const ex = rx * Math.cos(ta), ey = ry * Math.sin(ta);
                const tx = cx + ex * ct - ey * st;
                const ty = cy + ex * st + ey * ct;
                ctx.globalAlpha = (1 - k / 9) * (frontPass ? 0.65 : 0.25);
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(tx, ty, 1.8 * (1 - k / 12), 0, Math.PI * 2);
                ctx.fill();
            }
            const ex = rx * Math.cos(satA), ey = ry * Math.sin(satA);
            const sx = cx + ex * ct - ey * st;
            const sy = cy + ex * st + ey * ct;
            ctx.globalAlpha = frontPass ? 0.95 : 0.45;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 0.35;
            ctx.beginPath();
            ctx.arc(sx, sy, 7.0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Back half of 3D orbits (tighter radii so peripheral cards stay 100% readable)
    drawOrbit(134, 42, -24, 0.0, '#00FF88', false);
    drawOrbit(114, 36, 30, 2.2, '#00D9FF', false);
    drawOrbit(88, 26, 0, 4.1, '#8B5CF6', false);

    // 3. TRUE 4D TESSERACT (16 vertices, 32 edges, exact integer harmonic loop!)
    const verts4D = [];
    for (let i = 0; i < 16; i++) {
        verts4D.push([
            (i & 1) ? 1 : -1,
            (i & 2) ? 1 : -1,
            (i & 4) ? 1 : -1,
            (i & 8) ? 1 : -1
        ]);
    }
    const edges4D = [];
    for (let i = 0; i < 16; i++) {
        for (let j = i + 1; j < 16; j++) {
            const x = i ^ j;
            if (x === 1 || x === 2 || x === 4 || x === 8) edges4D.push([i, j]);
        }
    }
    // Rotation planes (all integer multiples of t for PERFECT seamless inside-out 4D loop!)
    const aXW = t;
    const aYW = 2 * t;
    const aXZ = t;
    const aYZ = 0.58;

    function rot4D(v) {
        let [x, y, z, w] = v;
        let c, s, u1, u2;
        // XW plane rotation (4th dimension!)
        c = Math.cos(aXW); s = Math.sin(aXW);
        u1 = x * c - w * s; u2 = x * s + w * c; x = u1; w = u2;
        // YW plane rotation (4th dimension!)
        c = Math.cos(aYW); s = Math.sin(aYW);
        u1 = y * c - w * s; u2 = y * s + w * c; y = u1; w = u2;
        // XZ plane rotation (3D yaw)
        c = Math.cos(aXZ); s = Math.sin(aXZ);
        u1 = x * c - z * s; u2 = x * s + z * c; x = u1; z = u2;
        // YZ plane tilt (3D pitch)
        c = Math.cos(aYZ); s = Math.sin(aYZ);
        u1 = y * c - z * s; u2 = y * s + z * c; y = u1; z = u2;
        // Stereographic 4D -> 3D projection
        const d4 = 2.85;
        const p4 = 1.65 / (d4 - w);
        const x3 = x * p4, y3 = y * p4, z3 = z * p4;
        // Perspective 3D -> 2D projection
        const d3 = 4.2;
        const p3 = 185 / (d3 - z3);
        return {
            x: cx + x3 * p3,
            y: cy + y3 * p3,
            z: z3,
            w: w,
            scale: p3 / 44
        };
    }

    const projected = verts4D.map(rot4D);

    // Holographic radial core glow behind tesseract
    const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 92);
    coreGlow.addColorStop(0, 'rgba(0,255,136,0.22)');
    coreGlow.addColorStop(0.45, 'rgba(0,217,255,0.09)');
    coreGlow.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.fill();

    // Sort 32 edges back-to-front by average (z + w*0.5)
    const sortedEdges = edges4D.map(([a, b]) => {
        const va = projected[a], vb = projected[b];
        const depth = (va.z + vb.z) * 0.5 + (va.w + vb.w) * 0.25;
        const wNorm = Math.max(0, Math.min(1, ((va.w + vb.w) * 0.5 + 1.5) / 3.0));
        return {va, vb, depth, wNorm};
    }).sort((e1, e2) => e1.depth - e2.depth);

    function lerpColor(tVal) {
        // #8B5CF6 (violet, far w) -> #00D9FF (cyan, mid w) -> #00FF88 (emerald, near w)
        if (tVal < 0.5) {
            const k = tVal * 2;
            const r = Math.round(139 + (0 - 139) * k);
            const g = Math.round(92 + (217 - 92) * k);
            const b = Math.round(246 + (255 - 246) * k);
            return `rgb(${r},${g},${b})`;
        } else {
            const k = (tVal - 0.5) * 2;
            const r = 0;
            const g = Math.round(217 + (255 - 217) * k);
            const b = Math.round(255 + (136 - 255) * k);
            return `rgb(${r},${g},${b})`;
        }
    }

    ctx.lineCap = 'round';
    for (const e of sortedEdges) {
        const col = lerpColor(e.wNorm);
        const alpha = 0.26 + e.wNorm * 0.72;
        const lw = 0.9 + e.wNorm * 1.45;
        // Soft under-glow pass
        ctx.strokeStyle = col;
        ctx.globalAlpha = alpha * 0.3;
        ctx.lineWidth = lw + 2.8;
        ctx.beginPath();
        ctx.moveTo(e.va.x, e.va.y);
        ctx.lineTo(e.vb.x, e.vb.y);
        ctx.stroke();
        // Sharp core wireframe pass
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(e.va.x, e.va.y);
        ctx.lineTo(e.vb.x, e.vb.y);
        ctx.stroke();
    }

    // Draw vertices sorted back-to-front
    const sortedVerts = projected.slice().sort((a, b) => a.z - b.z);
    for (const v of sortedVerts) {
        const wNorm = Math.max(0, Math.min(1, (v.w + 1.5) / 3.0));
        const col = lerpColor(wNorm);
        ctx.globalAlpha = 0.4 + wNorm * 0.6;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(v.x, v.y, 1.8 + wNorm * 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.55 + wNorm * 0.4;
        ctx.beginPath();
        ctx.arc(v.x, v.y, 0.8 + wNorm * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // Center singularity pulse
    const singR = 3.2 + 1.8 * (0.5 + 0.5 * Math.sin(2 * t));
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#F5F7FA';
    ctx.beginPath();
    ctx.arc(cx, cy, singR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Front half of 3D orbits (drawn OVER the tesseract for real occlusion!)
    drawOrbit(134, 42, -24, 0.0, '#00FF88', true);
    drawOrbit(114, 36, 30, 2.2, '#00D9FF', true);
    drawOrbit(88, 26, 0, 4.1, '#8B5CF6', true);

    // Subtle holographic vertical scanline
    const scanY = 72 + ((prog * 280) % 266);
    const scanGrad = ctx.createLinearGradient(0, scanY - 10, 0, scanY + 10);
    scanGrad.addColorStop(0, 'rgba(0,255,136,0)');
    scanGrad.addColorStop(0.5, 'rgba(0,255,136,0.08)');
    scanGrad.addColorStop(1, 'rgba(0,255,136,0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(622, scanY - 10, 526, 20);

    ctx.restore();
}"""

# =============================================================================
# 2. STORYLINE: TRAVELING QUANTUM SIGNAL & ACT NODE PULSE
# =============================================================================
storyline_overlay_js = """function(ctx, W, H, prog) {
    const t = prog * Math.PI * 2;
    // Traveling signal along horizontal conduit (x=160 -> 1030)
    const nodes = [
        {x: 160, col: '#00FF88'},
        {x: 385, col: '#00D9FF'},
        {x: 610, col: '#FFB84D'},
        {x: 835, col: '#8B5CF6'},
        {x: 1030, col: '#00DFA5'},
    ];
    const px = 160 + (1030 - 160) * prog;
    let pcol = '#00FF88';
    for (let i = 0; i < nodes.length; i++) {
        if (px >= nodes[i].x - 30) pcol = nodes[i].col;
    }

    // Glowing trail
    for (let k = 10; k >= 1; k--) {
        const tx = px - k * 8;
        if (tx < 160) continue;
        ctx.fillStyle = pcol;
        ctx.globalAlpha = (1 - k / 11) * 0.45;
        ctx.beginPath();
        ctx.arc(tx, 210, 3.5 * (1 - k / 16), 0, Math.PI * 2);
        ctx.fill();
    }
    // Head packet
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = pcol;
    ctx.beginPath();
    ctx.arc(px, 210, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pcol;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(px, 210, 9 + 3 * Math.sin(t * 4), 0, Math.PI * 2);
    ctx.stroke();

    // Pulse act node rings when signal passes
    nodes.forEach((n, idx) => {
        const dist = Math.abs(px - n.x);
        const proximity = Math.max(0, 1 - dist / 95);
        const base = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2 + idx));
        ctx.strokeStyle = n.col;
        ctx.lineWidth = 1.5 + proximity * 1.5;
        ctx.globalAlpha = Math.min(1, base + proximity * 0.65);
        ctx.beginPath();
        ctx.arc(n.x, 210, 10 + proximity * 8, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.globalAlpha = 1;
}"""

# =============================================================================
# 3. EXPERTISE: CENTRAL HUB ORBIT + CONDUIT DATA PACKETS
# =============================================================================
expertise_overlay_js = """function(ctx, W, H, prog) {
    const t = prog * Math.PI * 2;
    const conduits = [
        {x1: 440, y1: 230, x2: 380, y2: 180, col: '#00FF88'},
        {x1: 760, y1: 230, x2: 820, y2: 180, col: '#00D9FF'},
        {x1: 440, y1: 270, x2: 380, y2: 370, col: '#9875FF'},
        {x1: 760, y1: 270, x2: 820, y2: 370, col: '#00DFA5'},
        {x1: 600, y1: 295, x2: 600, y2: 365, col: '#00FF88'},
    ];
    conduits.forEach((c, idx) => {
        const p = (prog + idx * 0.2) % 1;
        const x = c.x1 + (c.x2 - c.x1) * p;
        const y = c.y1 + (c.y2 - c.y1) * p;
        ctx.fillStyle = c.col;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(x, y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
    });

    // Subtle breathing glow halo around central hub
    const hubA = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2));
    ctx.strokeStyle = '#00FF88';
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = hubA;
    ctx.strokeRect(437, 202, 326, 96);

    // Subtle scan sweep across header line
    const sx = 220 + 760 * prog;
    ctx.fillStyle = '#00D9FF';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(sx, 88, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
}"""

# =============================================================================
# 4. ARCHITECTURE: MULTI-TIER PACKET CASCADE
# =============================================================================
architecture_overlay_js = """function(ctx, W, H, prog) {
    const t = prog * Math.PI * 2;
    const cols = ['#00FF88', '#00D9FF', '#00FF88', '#00D9FF', '#00FF88', '#9875FF'];
    const tierYs = [84, 144, 204, 264, 324, 384];
    // Cascade glowing horizontal pulses left -> right inside each tier
    tierYs.forEach((y, i) => {
        const localP = (prog * 1.0 + i * 0.14) % 1;
        const px = 290 + localP * 830;
        const grad = ctx.createLinearGradient(px - 60, y, px + 20, y);
        grad.addColorStop(0, 'rgba(0,255,136,0)');
        grad.addColorStop(0.75, cols[i]);
        grad.addColorStop(1, 'rgba(0,255,136,0)');
        ctx.save();
        ctx.globalAlpha = 0.55 * Math.sin(localP * Math.PI);
        ctx.fillStyle = grad;
        ctx.fillRect(px - 60, y, 80, 2.5);
        ctx.restore();

        // Vertical connector packet dropping between tiers
        if (i < 5) {
            const vp = (prog * 2 + i * 0.25) % 1;
            const vy = y + 48 + vp * 12;
            ctx.fillStyle = cols[i];
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            ctx.arc(600, vy, 2.6, 0, Math.PI * 2);
            ctx.fill();
        }
        // Pulsing tier status LED
        ctx.fillStyle = cols[i];
        ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + i * 0.9));
        ctx.beginPath();
        ctx.arc(78, y + 29, 4.8, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}"""

# =============================================================================
# 5. PROJECTS: SUBTLE SPECULAR SWEEP & LED TELEMETRY (TINY FILE SIZE!)
# =============================================================================
projects_overlay_js = """function(ctx, W, H, prog) {
    const t = prog * Math.PI * 2;
    const cards = [
        {x: 50, y: 105, col: '#00FF88'},
        {x: 620, y: 105, col: '#00D9FF'},
        {x: 50, y: 255, col: '#00FF88'},
        {x: 620, y: 255, col: '#00DFA5'},
        {x: 50, y: 405, col: '#00FF88'},
        {x: 620, y: 405, col: '#9875FF'},
    ];
    // Pulsing LEDs + hairline specular bar on top border
    cards.forEach((c, i) => {
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.05));
        ctx.fillStyle = c.col;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(c.x + 22, c.y + 24, 6.2, 0, Math.PI * 2);
        ctx.fill();

        const hp = (prog + i * 0.16) % 1;
        const hx = c.x + 12 + hp * 460;
        const g = ctx.createLinearGradient(hx - 40, c.y, hx + 40, c.y);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.5, c.col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.7 * Math.sin(hp * Math.PI);
        ctx.fillStyle = g;
        ctx.fillRect(hx - 40, c.y, 80, 2);
    });
    // Header divider scan dot
    ctx.fillStyle = '#00D9FF';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(220 + 760 * prog, 88, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
}"""

# =============================================================================
# 6. FOOTER: 3D PERSPECTIVE SCROLLING CYBER HORIZON GRID
# =============================================================================
footer_overlay_js = """function(ctx, W, H, prog) {
    const t = prog * Math.PI * 2;
    const hzY = 140;
    ctx.save();
    ctx.beginPath();
    ctx.rect(4, hzY, W - 8, H - hzY - 18);
    ctx.clip();

    // Animated scrolling perspective depth lines rushing toward viewer
    const numRows = 6;
    for (let r = 0; r < numRows; r++) {
        const u = (r + prog) / numRows;
        const depth = u * u * u; // perspective foreshortening!
        const y = hzY + depth * (H - hzY);
        ctx.strokeStyle = '#00FF88';
        ctx.globalAlpha = 0.1 + depth * 0.38;
        ctx.lineWidth = 0.8 + depth * 0.8;
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(W - 20, y);
        ctx.stroke();
    }
    ctx.restore();

    // Horizon laser scanner diamond sweeping smoothly back & forth
    const sx = 600 + 480 * Math.sin(t);
    ctx.fillStyle = '#00D9FF';
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(sx, hzY - 5);
    ctx.lineTo(sx + 6, hzY);
    ctx.lineTo(sx, hzY + 5);
    ctx.lineTo(sx - 6, hzY);
    ctx.closePath();
    ctx.fill();

    // Center crest pulse
    const cr = 7 + 3 * (0.5 + 0.5 * Math.sin(t * 2));
    ctx.strokeStyle = '#00FF88';
    ctx.globalAlpha = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(600, hzY, cr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
}"""


def sync_preview_assets():
    """Keep motion-preview/assets strictly synchronized with assets/."""
    if not PREVIEW_ASSETS_DIR.exists():
        return
    synced = 0
    for src in ASSETS_DIR.rglob("*"):
        if src.is_file():
            rel = src.relative_to(ASSETS_DIR)
            dst = PREVIEW_ASSETS_DIR / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            synced += 1
    print(f"[SYNC] Synchronized {synced} assets into motion-preview/assets/")


def main():
    try:
        print("=== RENDERING ALL 6 HIGH-FIDELITY 3D/4D ANIMATED GIFS ===")
        # 1. Hero (true 4D inside-out tesseract + occluded 3D orbits): 48 frames @ 20fps
        render_gif_asset("/assets/hero.svg", "hero-motion.gif", 1200, 380, 48, 20,
                         hero_overlay_js, max_colors=256, svg_mutator_js=hero_svg_mutator)

        # 2. Storyline (full 5-act vibrant palette + traveling quantum signal): 36 frames @ 18fps
        render_gif_asset("/assets/storyline.svg", "storyline-motion.gif", 1200, 520, 36, 18,
                         storyline_overlay_js, max_colors=256)

        # 3. Expertise (fixed wrap + animated conduit packets): 30 frames @ 15fps
        render_gif_asset("/assets/expertise.svg", "expertise-motion.gif", 1200, 540, 30, 15,
                         expertise_overlay_js, max_colors=256)

        # 4. Architecture (6-layer cascade pulses): 32 frames @ 16fps
        render_gif_asset("/assets/architecture.svg", "architecture-motion.gif", 1200, 480, 32, 16,
                         architecture_overlay_js, max_colors=256)

        # 5. Projects (fixed wrap + specular top bars, compact size): 24 frames @ 12fps
        render_gif_asset("/assets/projects.svg", "projects-motion.gif", 1200, 580, 24, 12,
                         projects_overlay_js, max_colors=256)

        # 6. Footer (3D perspective scrolling horizon grid): 24 frames @ 15fps
        render_gif_asset("/assets/footer.svg", "footer-motion.gif", 1200, 220, 24, 15,
                         footer_overlay_js, max_colors=192)

        sync_preview_assets()
        print("\n=== ALL 6 3D/4D GIFS RENDERED & SYNCED ===")
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
