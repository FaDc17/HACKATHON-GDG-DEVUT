import csv
import io
import os
import unittest
from unittest.mock import patch

from app import _evaluate_csv


def kaggle_weekly_csv() -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        ["provincia", "anio", "semana_epi", "casos", "temperatura", "humedad"]
    )
    for year in range(2014, 2024):
        for week in range(1, 53):
            writer.writerow(["PIURA", year, week, 5, 26, 80])
    for week, cases in zip(range(7, 11), (10, 12, 15, 24)):
        writer.writerow(["PIURA", 2024, week, cases, 27, 85])
    return output.getvalue()


class AlertApiTests(unittest.TestCase):
    def test_kaggle_csv_returns_rule_alert_and_labeled_template(self) -> None:
        with patch.dict(os.environ, {"GEMMA_API_URL": ""}):
            result = _evaluate_csv(kaggle_weekly_csv())

        self.assertEqual(result["cutoff"], {"year": 2024, "epi_week": 10})
        self.assertEqual(len(result["alerts"]), 1)
        alert = result["alerts"][0]
        self.assertEqual(alert["severity"], "grave")
        self.assertEqual(alert["narrative"]["source"], "plantilla")
        self.assertIn("no fue generado por Gemma", alert["narrative"]["warning"])
        self.assertEqual(alert["rising_weeks"], 3)


if __name__ == "__main__":
    unittest.main()
