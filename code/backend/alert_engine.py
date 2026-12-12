from __future__ import annotations

from collections import defaultdict
from dataclasses import asdict, dataclass
from statistics import median
from typing import Iterable


FACTOR = 1.5
MIN_CASES = 20
HISTORY_YEARS = 10
WEEKS_PER_YEAR = 52


class AlertDataError(ValueError):
    pass


@dataclass(frozen=True)
class WeeklyObservation:
    department: str
    year: int
    epi_week: int
    cases: int
    temperature_c: float
    humidity_pct: float


@dataclass(frozen=True)
class AlertFacts:
    department: str
    year: int
    epi_week: int
    cases: int
    historical_median: float
    cases_ratio: float
    alert_threshold: float
    temperature_vs_normal_c: float
    humidity_pct: float
    rising_weeks: int
    severity: str
    confidence: str
    outbreak_in_progress: bool


@dataclass(frozen=True)
class Evaluation:
    cutoff_year: int
    cutoff_week: int
    assessed_departments: tuple[str, ...]
    alerts: tuple[AlertFacts, ...]
    data_gaps: tuple[str, ...]


def _week_number(value: int) -> int:
    if value == 53:
        return 52
    return value


def _ordinal(year: int, week: int) -> int:
    return year * WEEKS_PER_YEAR + week - 1


def _year_week(ordinal: int) -> tuple[int, int]:
    year, week_index = divmod(ordinal, WEEKS_PER_YEAR)
    return year, week_index + 1


def _percentile_25(values: list[float]) -> float:
    ordered = sorted(values)
    position = (len(ordered) - 1) * 0.25
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    fraction = position - lower
    return ordered[lower] + (ordered[upper] - ordered[lower]) * fraction


def severity_for_ratio(ratio: float) -> str:
    if ratio < 2:
        return "leve"
    if ratio <= 3:
        return "moderada"
    return "grave"


def _validate_observations(
    observations: Iterable[WeeklyObservation],
) -> list[WeeklyObservation]:
    normalized: list[WeeklyObservation] = []
    seen: set[tuple[str, int, int]] = set()

    for item in observations:
        department = item.department.strip().upper()
        if not department:
            raise AlertDataError("Cada registro debe incluir un departamento.")
        if item.year < 1900 or item.year > 9999:
            raise AlertDataError(f"Año no válido para {department}: {item.year}.")
        if item.epi_week < 1 or item.epi_week > 53:
            raise AlertDataError(
                f"Semana epidemiológica no válida para {department}: {item.epi_week}."
            )
        if item.cases < 0:
            raise AlertDataError(f"El conteo de casos no puede ser negativo: {department}.")
        if not 0 <= item.humidity_pct <= 100:
            raise AlertDataError(f"Humedad no válida para {department}: debe estar entre 0 y 100.")
        if not all(
            map(
                lambda value: value == value and abs(value) != float("inf"),
                (item.temperature_c, item.humidity_pct),
            )
        ):
            raise AlertDataError(f"Temperatura o humedad no numérica para {department}.")

        week = _week_number(item.epi_week)
        key = (department, item.year, week)
        if key in seen:
            raise AlertDataError(
                f"Hay más de un registro para {department}, {item.year}, semana {week}. "
                "Exporta la tabla semanal agregada del notebook."
            )
        seen.add(key)
        normalized.append(
            WeeklyObservation(
                department=department,
                year=item.year,
                epi_week=week,
                cases=item.cases,
                temperature_c=item.temperature_c,
                humidity_pct=item.humidity_pct,
            )
        )

    if not normalized:
        raise AlertDataError("El archivo no contiene registros semanales.")
    return normalized


def evaluate_alerts(observations: Iterable[WeeklyObservation]) -> Evaluation:
    rows = _validate_observations(observations)
    by_department: dict[str, list[WeeklyObservation]] = defaultdict(list)
    by_period: dict[tuple[str, int], WeeklyObservation] = {}

    for row in rows:
        by_department[row.department].append(row)
        by_period[(row.department, _ordinal(row.year, row.epi_week))] = row

    latest_by_department = {
        department: max(_ordinal(row.year, row.epi_week) for row in department_rows)
        for department, department_rows in by_department.items()
    }
    cutoff = min(latest_by_department.values())
    cutoff_year, cutoff_week = _year_week(cutoff)
    departments = tuple(sorted(by_department))
    alerts: list[AlertFacts] = []
    data_gaps: list[str] = []

    for department in departments:
        current = by_period.get((department, cutoff))
        if current is None:
            data_gaps.append(
                f"{department}: no tiene registro para el corte común "
                f"{cutoff_year}, semana {cutoff_week}."
            )
            continue

        history_start = cutoff_year - HISTORY_YEARS
        history = [
            row
            for row in by_department[department]
            if history_start <= row.year < cutoff_year
        ]
        weekly_history = {
            (row.year, row.epi_week): row
            for row in history
        }
        missing_weeks = [
            (year, week)
            for year in range(history_start, cutoff_year)
            for week in range(1, WEEKS_PER_YEAR + 1)
            if (year, week) not in weekly_history
        ]
        if missing_weeks:
            data_gaps.append(
                f"{department}: faltan semanas históricas en el periodo "
                f"{history_start}-{cutoff_year - 1}; no se evaluó."
            )
            continue

        same_week_history = [
            weekly_history[(year, cutoff_week)]
            for year in range(history_start, cutoff_year)
        ]
        case_median = float(median(row.cases for row in same_week_history))
        case_threshold = max(case_median * FACTOR, MIN_CASES)

        medians_by_week = {
            week: float(
                median(
                    weekly_history[(year, week)].cases
                    for year in range(history_start, cutoff_year)
                )
            )
            for week in range(1, WEEKS_PER_YEAR + 1)
        }
        anomalous_history = [
            row
            for row in history
            if row.cases
            > max(medians_by_week[row.epi_week] * FACTOR, MIN_CASES)
        ]
        climate_reference = anomalous_history if len(anomalous_history) >= 15 else history
        temperature_floor = _percentile_25(
            [row.temperature_c for row in climate_reference]
        )
        humidity_floor = _percentile_25(
            [row.humidity_pct for row in climate_reference]
        )
        normal_temperature = sum(row.temperature_c for row in same_week_history) / len(
            same_week_history
        )

        recent = [
            by_period.get((department, cutoff - offset))
            for offset in range(3, -1, -1)
        ]
        if any(row is None for row in recent):
            data_gaps.append(
                f"{department}: faltan datos en las cuatro semanas necesarias "
                "para evaluar la tendencia."
            )
            continue
        recent_rows = [row for row in recent if row is not None]
        rising = all(
            first.cases < second.cases
            for first, second in zip(recent_rows, recent_rows[1:])
        )

        temperature_signal = current.temperature_c >= normal_temperature
        percentile_signal = (
            current.temperature_c >= temperature_floor
            and current.humidity_pct >= humidity_floor
        )
        climate_favorable = temperature_signal or percentile_signal
        case_anomaly = current.cases > case_threshold
        if not (case_anomaly and rising and climate_favorable):
            continue

        ratio = round(current.cases / max(case_median, 1), 2)
        outbreak_in_progress = False
        for row in recent_rows:
            row_baseline = [
                weekly_history[(year, row.epi_week)].cases
                for year in range(history_start, cutoff_year)
            ]
            row_median = float(median(row_baseline))
            row_ratio = row.cases / max(row_median, 1)
            if row.cases >= 100 and row_ratio >= 3:
                outbreak_in_progress = True
                break

        alerts.append(
            AlertFacts(
                department=department,
                year=cutoff_year,
                epi_week=cutoff_week,
                cases=current.cases,
                historical_median=case_median,
                cases_ratio=ratio,
                alert_threshold=round(case_threshold, 2),
                temperature_vs_normal_c=round(
                    current.temperature_c - normal_temperature, 1
                ),
                humidity_pct=round(current.humidity_pct, 1),
                rising_weeks=3,
                severity=severity_for_ratio(ratio),
                confidence="alta"
                if temperature_signal and percentile_signal
                else "moderada",
                outbreak_in_progress=outbreak_in_progress,
            )
        )

    return Evaluation(
        cutoff_year=cutoff_year,
        cutoff_week=cutoff_week,
        assessed_departments=departments,
        alerts=tuple(alerts),
        data_gaps=tuple(data_gaps),
    )


def alert_facts_dict(alert: AlertFacts) -> dict[str, object]:
    return asdict(alert)
