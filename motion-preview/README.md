# Motion Lab

[Download the project ZIP](https://github.com/Hellthefox808/Hellthefox808/archive/refs/heads/main.zip), extract it and open `motion-preview/index.html` in a browser. The preview works offline. GitHub shows the HTML source when you click the file in the repository.

## Controls

- Choose **Explore 4D** to bring the geometry to the foreground. Drag or use arrow keys to rotate the model.
- Select **Next shape** or press **D** to cycle through the tesseract, 16-cell, 24-cell, Clifford torus and Hopf fibration. **Switch projection** changes the camera mapping.
- Choose **View profile** to return. Use the arrow keys on a selected tab to compare banners. Select a format to inspect the animated vector, GIF or static artwork.
- **Pause motion** stops automatic movement and replaces moving artwork with its static version. A system preference for reduced motion starts the preview paused. You can still rotate the model manually.
- **C** opens particle and camera settings. **T** changes the theme. **?** lists shortcuts. Audio stays off until you enable it.

## Rebuild the banners

Run the following commands from the repository root with Python 3.10 or later and FFmpeg compiled with the librsvg decoder.

```sh
python3 scripts/render_static.py
python3 scripts/render_gifs.py
python3 scripts/verify.py --all
node --test scripts/motion.test.cjs
python3 -m unittest discover -s scripts
```

The two renderers read the same geometry in `scripts/scenes.py` and update both asset directories. The SVG animation interpolates path samples. The GIF samples each scene at 18 frames per second. Text rendering can differ slightly across operating systems. No build is needed to open the checked-in preview.
