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
            paths = root.findall(".//{*}animate")
            self.assertTrue(paths, name)
            for animation in paths:
                frames = animation.get("values").split(";")
                self.assertEqual(frames[0], frames[-1])
                self.assertGreater(len(set(frames)), 1)
                commands = {re.sub("[^A-Za-z]", "", frame) for frame in frames}
                self.assertEqual(len(commands), 1)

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
