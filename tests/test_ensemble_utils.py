import unittest

import numpy as np

from kwan_exp.ensemble_utils import (
    MODEL_NAMES,
    _rank_average,
    best_f1_threshold,
    binary_metrics,
    fit_ensemble_candidates,
    model_subsets,
)


class EnsembleUtilsTests(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(42)

        def make_split(size):
            labels = (rng.random(size) < 0.15).astype(np.int32)
            probabilities = {
                name: np.clip(
                    0.05 + 0.75 * labels + rng.normal(0.0, 0.15, size),
                    0.001,
                    0.999,
                )
                for name in MODEL_NAMES
            }
            return labels, probabilities

        self.oof_labels, self.oof_probabilities = make_split(400)
        self.val_labels, self.val_probabilities = make_split(200)
        _, self.test_probabilities = make_split(180)

    def test_builds_all_two_three_and_four_model_combinations(self):
        self.assertEqual(len(model_subsets()), 11)
        self.assertEqual(
            sorted(len(subset) for subset in model_subsets()),
            [2] * 6 + [3] * 4 + [4],
        )

        candidates, _ = fit_ensemble_candidates(
            self.oof_probabilities,
            self.oof_labels,
            self.val_probabilities,
            self.val_labels,
            self.test_probabilities,
        )
        self.assertEqual(len(candidates), 55)
        self.assertTrue(all(np.isfinite(item["test_scores"]).all() for item in candidates.values()))

    def test_weighted_vote_configs_are_simplex_weights(self):
        candidates, config_rows = fit_ensemble_candidates(
            self.oof_probabilities,
            self.oof_labels,
            self.val_probabilities,
            self.val_labels,
            self.test_probabilities,
        )
        self.assertEqual(len(candidates), 55)
        for method in ("soft_vote_weighted", "calibrated_soft_vote"):
            method_rows = [row for row in config_rows if row["method"] == method]
            grouped = {}
            for row in method_rows:
                grouped.setdefault(row["candidate_id"], []).append(row["weight_or_coefficient"])
            self.assertEqual(len(grouped), 11)
            for weights in grouped.values():
                self.assertAlmostEqual(sum(weights), 1.0)
                self.assertTrue(all(weight >= 0.0 for weight in weights))

    def test_threshold_metrics_use_validation_selected_cutoff(self):
        labels = np.array([0, 0, 1, 1], dtype=np.int32)
        scores = np.array([0.1, 0.4, 0.6, 0.9])
        threshold = best_f1_threshold(labels, scores)
        result = binary_metrics(labels, scores, threshold)
        self.assertEqual(result["tp"] + result["fn"], 2)
        self.assertEqual(result["tn"] + result["fp"], 2)
        self.assertGreaterEqual(threshold, 0.0)
        self.assertLessEqual(threshold, 1.0)

    def test_rank_average_handles_ties_within_each_day(self):
        probabilities = np.array([
            [0.1, 0.4],
            [0.1, 0.2],
            [0.9, 0.8],
            [0.9, 0.8],
        ])
        groups = np.array([1, 1, 2, 2])
        scores = _rank_average(probabilities, groups)
        np.testing.assert_allclose(scores, [0.875, 0.625, 0.75, 0.75])


if __name__ == "__main__":
    unittest.main()
