"""Export two-times-resolution PNGs with FFmpeg's librsvg decoder."""
import subprocess

from scenes import HEIGHTS, ROOT, save, write_vectors


def render_static(name):
    write_vectors(name)
    png = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-width", "2400", "-i", str(ROOT / "assets" / f"{name}.svg"),
        "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"
    ])
    save(f"static/{name}.png", png)


if __name__ == "__main__":
    for name in HEIGHTS:
        render_static(name)
