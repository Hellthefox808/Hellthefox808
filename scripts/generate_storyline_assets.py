"""Regenerate the standalone storyline in all four formats."""
from render_gifs import render_gif
from render_static import render_static
from scenes import scene


def build_storyline_svg(animated: bool = False) -> str:
    return scene("storyline", animated=animated)


def main():
    render_static("storyline")
    render_gif("storyline")


if __name__ == "__main__":
    main()
