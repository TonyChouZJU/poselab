"""Run from this folder with python -m unittest -v."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import numpy as np

import handeye as h


class CalibrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.frames = [h.sample(i, "wide") for i in range(12)]

    def test_corner_order_and_pixel_refinement(self):
        np.testing.assert_array_equal(h.points()[[0, 17, 34]], [[-84, -56, 0], [0, 0, 0], [84, 56, 0]])
        coarse, fine = [np.mean([np.linalg.norm(row[key] - row["ideal"], axis=1)
                                 for row in self.frames]) for key in ("coarse", "sub")]
        self.assertLess(fine, coarse)
        with self.assertRaises(ValueError):
            h.detect(np.full((480, 640), 128, np.uint8))

    def test_noise_free_and_default(self):
        for mode, mm in [("wrist", 2.038), ("fixed", 1.917)]:
            with self.subTest(mode=mode):
                X, Y = h.geometry(mode)
                F, H, _ = h.observed(self.frames, mode, 0, 0, 42, "ideal")
                actual = h.handeye(F, H)
                np.testing.assert_allclose(actual, X, atol=1e-5)
                for f, target in zip(F, H):
                    np.testing.assert_allclose(f @ actual @ target, Y, atol=1e-5)
                F, H, rms = h.observed(self.frames, mode, .35, 1, 42)
                self.assertAlmostEqual(h.error(h.handeye(F, H), X)[0], mm, delta=.005)
                self.assertAlmostEqual(np.sqrt(np.mean(np.square(rms))), .472, delta=.002)

    def test_degenerate_trajectories(self):
        for mode in ("wrist", "fixed"):
            for profile, rank in [("slide", 0), ("single", 2), ("wide", 3), ("narrow", 3)]:
                G = [h.wrist(h.board_pose(i, profile), mode) for i in range(24)]
                self.assertEqual(int(np.sum(h.excitation(h.inputs(G, mode)) > 1e-7)), rank)

    def test_manifest_io_and_invalid_transform(self):
        for mode in ("wrist", "fixed"):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as temp:
                script = Path(h.__file__)
                path = Path(temp) / "manifest.json"
                subprocess.run([sys.executable, str(script), "--save", temp,
                                "--mode", mode, "--frames", "6"], check=True, capture_output=True)
                saved_mode, G, H, rms = h.real_data(path)
                self.assertEqual(saved_mode, mode)
                self.assertEqual(len(rms), 6)
                actual = h.handeye(h.inputs(G, mode), H)
                self.assertLess(h.error(actual, h.geometry(mode)[0])[0], .3)
                data = json.loads(path.read_text())
                check = path.with_name("check.json")
                check.write_text(json.dumps(dict(data, frames=data["frames"][4:])))
                data["frames"] = data["frames"][:4]
                path.write_text(json.dumps(data))
                cli = [sys.executable, str(script), "--input", str(path), "--check"]
                subprocess.run([*cli, str(check)], check=True, capture_output=True)
                self.assertNotEqual(subprocess.run([*cli, str(path)], capture_output=True).returncode, 0)
                data["frames"][0]["G"][0][0] += .5
                path.write_text(json.dumps(data))
                with self.assertRaisesRegex(ValueError, "刚体变换"):
                    h.real_data(path)


if __name__ == "__main__":
    unittest.main()
