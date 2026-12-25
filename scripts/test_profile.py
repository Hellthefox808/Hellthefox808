"""Offline regression checks for generated motion and public activity."""
import re
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import update_activity as activity
import update_analytics as analytics
from scenes import HEIGHTS, ROOT, scene


class MotionTests(unittest.TestCase):
    def test_vectors_match_renderer(self):
        for name in HEIGHTS:
            for animated in (False, True):
                path = f"motion/{name}-motion.svg" if animated else f"{name}.svg"
                with self.subTest(path=path):
                    actual = (ROOT / "assets" / path).read_text(encoding="utf-8")
                    self.assertEqual(actual, scene(name, animated=animated))

    def test_loops_are_closed_and_move(self):
        for name in HEIGHTS:
            root = ET.fromstring(scene(name, animated=True))
            paths = root.findall(".//{*}animate[@attributeName='d']")
            self.assertTrue(paths, name)
            for animation in paths:
                frames = animation.get("values").split(";")
                self.assertEqual(frames[0], frames[-1])
                self.assertGreater(len(set(frames)), 1)
                commands = {re.sub("[^A-Za-z]", "", frame) for frame in frames}
                self.assertEqual(len(commands), 1)
            for pulse in root.findall(".//{*}animate[@attributeName='cy']"):
                vals = [float(v) for v in pulse.get("values").split(";")]
                self.assertGreater(len(set(vals)), 1)

    def test_readme_motion_and_fallbacks(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        sections = re.split(r"^## \d{2} // ", readme, flags=re.M)
        self.assertEqual(len(sections), 13)
        for section in sections:
            self.assertIn("./assets/motion/", section)
        for name in HEIGHTS:
            self.assertIn(f'srcset="./assets/{name}.svg"', readme)
            self.assertIn(f'srcset="./assets/motion/{name}-motion.svg"', readme)
            self.assertIn(f'src="./assets/animated/{name}-motion.gif"', readme)


class ActivityTests(unittest.TestCase):
    def test_missing_events_preserve_existing_readme(self):
        with patch.object(activity, "fetch_events", return_value=[]), patch.object(activity, "update_file") as write:
            self.assertEqual(activity.main(), 0)
            write.assert_not_called()

    def test_event_text_is_never_interpreted_as_markdown(self):
        event = dict(type="PushEvent", created_at="2026-12-20T12:00:00Z",
                     repo={"name": "user/repo"}, payload={"commits": [{"message": "bad|[link](url)"}]})
        table = activity.generate_markdown_table([event, event])
        self.assertEqual(len(table.splitlines()), 3)
        self.assertNotIn("bad", table)
        with TemporaryDirectory() as directory:
            target = Path(directory) / "README.md"
            target.write_text(f"intro\n{activity.START_MARKER}\n{activity.END_MARKER}\nend", encoding="utf-8")
            self.assertTrue(activity.update_file(target, table))
            self.assertFalse(activity.update_file(target, table))
            self.assertTrue(target.read_text(encoding="utf-8").endswith("\nend"))

    def test_no_invented_metrics_on_incomplete_response(self):
        data = ({"public_repos": 2}, [{"name": "partial"}], None)
        with patch.object(analytics, "fetch_live_data", return_value=data), patch.object(analytics, "write_and_sync") as write:
            self.assertEqual(analytics.main(), 0)
            write.assert_not_called()

    def test_event_outage_preserves_activity_graph(self):
        data = ({"public_repos": 1}, [{"language": "C++"}], None)
        with patch.object(analytics, "fetch_live_data", return_value=data), patch.object(analytics, "write_and_sync") as write:
            self.assertEqual(analytics.main(), 0)
            self.assertEqual(write.call_count, 3)
            for call in write.call_args_list:
                self.assertNotEqual(call.args[0], "activity-graph.svg")
                ET.fromstring(call.args[1])

    def test_events_sync_analytics_fallback_and_preserve_dotdot_repos(self):
        event = dict(type="PushEvent", created_at="2026-12-20T12:00:00Z",
                     repo={"name": "Hellthefox808/agri-tech-2..0"}, payload={})
        traversal = dict(type="PushEvent", created_at="2026-12-20T12:00:00Z",
                         repo={"name": "../evil"}, payload={})
        table = activity.generate_markdown_table([event, traversal])
        self.assertIn("agri-tech-2..0", table)
        self.assertNotIn("../evil", table)

        data = ({"public_repos": 1}, [{"language": "Python"}], [event])
        with (patch.object(analytics, "fetch_live_data", return_value=data),
              patch.object(analytics, "write_and_sync") as write,
              patch.object(analytics, "sync_analytics_fallback") as sync_fb):
            self.assertEqual(analytics.main(), 0)
            self.assertEqual(write.call_count, 4)
            sync_fb.assert_called_once()
            ET.fromstring(sync_fb.call_args.args[0])


class SceneGeometryTests(unittest.TestCase):
    def test_scenes_stay_within_canvas_across_loop(self):
        from scenes import shape_paths

        for name, h in HEIGHTS.items():
            tx, ty = 922, h // 2 + (12 if name == "hero" else 0)
            for i in range(72):
                for path in shape_paths(name, i / 72):
                    if "h0.1" in path:
                        continue
                    if name == "architecture":
                        m = re.match(r"M([-\d.]+),([-\d.]+)l([-\d.]+),([-\d.]+) ([-\d.]+),([-\d.]+) ([-\d.]+),([-\d.]+)Z", path)
                        cx, cy = float(m.group(1)), float(m.group(2))
                        pts = [(cx, cy)]
                        for k in (3, 5, 7):
                            cx += float(m.group(k)); cy += float(m.group(k + 1))
                            pts.append((cx, cy))
                    elif name == "footer":
                        m = re.match(r"M([-\d.]+),([-\d.]+)q([-\d.]+),([-\d.]+) ([-\d.]+),([-\d.]+)t([-\d.]+),([-\d.]+)", path)
                        x0, y0 = float(m.group(1)), float(m.group(2))
                        cx1, cy1 = x0 + float(m.group(3)), y0 + float(m.group(4))
                        x1, y1 = x0 + float(m.group(5)), y0 + float(m.group(6))
                        cx2, cy2 = 2 * x1 - cx1, 2 * y1 - cy1
                        x2, y2 = x1 + float(m.group(7)), y1 + float(m.group(8))
                        pts = []
                        for s in range(21):
                            t = s / 20
                            u = 1 - t
                            pts.append((u * u * x0 + 2 * u * t * cx1 + t * t * x1, u * u * y0 + 2 * u * t * cy1 + t * t * y1))
                            pts.append((u * u * x1 + 2 * u * t * cx2 + t * t * x2, u * u * y1 + 2 * u * t * cy2 + t * t * y2))
                    else:
                        nums = [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", path)]
                        pts = list(zip(nums[0::2], nums[1::2]))
                    for x, y in pts:
                        self.assertGreaterEqual(tx + x, 0, f"{name} frame {i}")
                        self.assertLessEqual(tx + x, 1200, f"{name} frame {i}")
                        self.assertGreaterEqual(ty + y, 0, f"{name} frame {i}")
                        self.assertLessEqual(ty + y, h, f"{name} frame {i}")

    def test_emblem_svgs_respect_reduced_motion(self):
        emblems = ("location", "stack", "pulse", "leadership", "learning", "research", "collaboration")
        for name in emblems:
            svg = (ROOT / "assets" / "motion" / f"{name}.svg").read_text(encoding="utf-8")
            self.assertIn("prefers-reduced-motion: no-preference", svg, name)
            ET.fromstring(svg)

    def test_scenes_expose_accessible_title_and_desc(self):
        for name in HEIGHTS:
            root = ET.fromstring(scene(name))
            labelled = (root.get("aria-labelledby") or "").split()
            self.assertIn(f"{name}Title", labelled)
            self.assertIn(f"{name}Desc", labelled)
            self.assertIsNotNone(root.find(f".//{{*}}title[@id='{name}Title']"))
            self.assertIsNotNone(root.find(f".//{{*}}desc[@id='{name}Desc']"))

    def test_projects_globe_meridians_never_collide(self):
        from math import cos, pi, sin, tau
        count = 10
        for f in range(72):
            shift = 0.065 * sin(tau * f / 72)
            rxs = sorted(abs(154 * cos((i + 0.25) * pi / count + shift)) for i in range(count))
            min_gap = min(rxs[k + 1] - rxs[k] for k in range(len(rxs) - 1))
            self.assertGreater(min_gap, 0.5, f"collision near frame {f}: {min_gap:.3f}px")
