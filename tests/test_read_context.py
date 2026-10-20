import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class ReadContextTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.source = Path(self.temp.name) / "demo.html"
        self.original = '<h1>Пример</h1>\n<img src="data:image/webp;base64,QUJDRA==" alt="текст">\n<script>run()</script>\n'
        self.source.write_text(self.original, encoding="utf-8")

    def run_reader(self, *args):
        script = Path(__file__).resolve().parents[1] / "scripts/read_context.py"
        return subprocess.run([sys.executable, str(script), str(self.source), *args], capture_output=True, text=True)

    def test_hides_embedded_payload_and_preserves_code_and_source(self):
        result = self.run_reader()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn("QUJDRA==", result.stdout)
        self.assertIn('alt="текст"', result.stdout)
        self.assertIn("<script>run()</script>", result.stdout)
        self.assertEqual(self.source.read_text(encoding="utf-8"), self.original)

    def test_range_uses_original_line_numbers(self):
        result = self.run_reader("--start", "3", "--end", "3")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout, "3: <script>run()</script>\n")

    def test_hides_wrapped_payload_without_shifting_following_lines(self):
        self.source.write_text('<img src="data:image/webp;base64,QUJD\n  RA==">\n<script>run()</script>\n', encoding="utf-8")
        result = self.run_reader()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn("QUJD", result.stdout)
        self.assertNotIn("RA==", result.stdout)
        self.assertIn("3: <script>run()</script>", result.stdout)

    def test_rejects_invalid_ranges(self):
        for args in [("--start", "0"), ("--start", "3", "--end", "2")]:
            with self.subTest(args=args):
                result = self.run_reader(*args)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
