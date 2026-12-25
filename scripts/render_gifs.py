"""Render one complete cycle per scene with a shared palette across frames."""
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from scenes import DURATION, FPS, HEIGHTS, save, scene


def render_gif(name):
    with TemporaryDirectory() as work:
        frames = FPS * DURATION
        for i in range(frames):
            frame = Path(work) / f"{i:03d}.svg"
            frame.write_text(scene(name, i / frames), encoding="utf-8")
        data = subprocess.check_output([
            "ffmpeg", "-v", "error", "-framerate", str(FPS), "-width", "720",
            "-i", f"{work}/%03d.svg", "-filter_complex",
            "format=rgb24,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none",
            "-loop", "0", "-f", "gif", "-"
        ])
        save(f"animated/{name}-motion.gif", data)


if __name__ == "__main__":
    for name in HEIGHTS:
        render_gif(name)
