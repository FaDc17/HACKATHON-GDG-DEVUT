import unittest

from alert_engine import WeeklyObservation, evaluate_alerts, severity_for_ratio


def observations_for_week_10(
    current_cases: tuple[int, int, int, int] = (10, 12, 15, 24),
    current_temperature: float = 27.0,
    current_humidity: float = 85.0,
) -> list[WeeklyObservation]:
    observations = []
    for year in range(2014, 2024):
        for week in range(1, 53):
            observations.append(
                WeeklyObservation(
                    department="PIURA",
                    year=year,
                    epi_week=week,
                    cases=5,
                    temperature_c=26.0,
                    humidity_pct=80.0,
                )
            )
    for week, cases in zip(range(7, 11), current_cases):
        observations.append(
            WeeklyObservation(
                department="PIURA",
                year=2024,
                epi_week=week,
                cases=cases,
                temperature_c=current_temperature,
                humidity_pct=current_humidity,
            )
        )
    return observations


class DengueAlertTests(unittest.TestCase):
    def test_alert_requires_anomaly_three_rises_and_favorable_climate(self) -> None:
        result = evaluate_alerts(observations_for_week_10())

        self.assertEqual(len(result.alerts), 1)
        alert = result.alerts[0]
        self.assertEqual(alert.severity, "grave")
        self.assertEqual(alert.confidence, "alta")
        self.assertEqual(alert.historical_median, 5)
        self.assertEqual(alert.cases_ratio, 4.8)
        self.assertEqual((alert.year, alert.epi_week), (2024, 10))

    def test_case_count_must_exceed_the_notebook_threshold(self) -> None:
        result = evaluate_alerts(
            observations_for_week_10(current_cases=(10, 12, 15, 20))
        )

        self.assertEqual(result.alerts, ())

    def test_three_increases_are_required(self) -> None:
        result = evaluate_alerts(
            observations_for_week_10(current_cases=(10, 12, 11, 24))
        )

        self.assertEqual(result.alerts, ())

    def test_climate_signal_is_required(self) -> None:
        result = evaluate_alerts(
            observations_for_week_10(
                current_temperature=20.0,
                current_humidity=50.0,
            )
        )

        self.assertEqual(result.alerts, ())

    def test_severity_matches_kaggle_ratio_bands(self) -> None:
        self.assertEqual(severity_for_ratio(1.99), "leve")
        self.assertEqual(severity_for_ratio(2.0), "moderada")
        self.assertEqual(severity_for_ratio(3.0), "moderada")
        self.assertEqual(severity_for_ratio(3.01), "grave")


if __name__ == "__main__":
    unittest.main()
