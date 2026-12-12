from __future__ import annotations

import asyncio
import csv
import io
import os
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from alert_engine import AlertDataError, WeeklyObservation, alert_facts_dict, evaluate_alerts
from narrative import generate_narrative


MAX_CSV_BYTES = 20 * 1024 * 1024
MAX_ROWS = 100_000

app = FastAPI(
    title="Rupa Unquy · Alertas tempranas",
    version="1.0.0",
    description=(
        "Detector epidemiológico basado en las reglas del notebook Kaggle. "
        "Gemma solo redacta; no calcula las alertas."
    ),
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://localhost:8443,http://localhost,capacitor://localhost",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health")
def health() -> dict[str, object]:
    return {
        "status": "ok",
        "alert_engine": "kaggle-rule-port-v1",
        "gemma_configured": bool(os.getenv("GEMMA_API_URL", "").strip() or os.getenv("OLLAMA_URL", "").strip()),
        "storage": "stateless; the uploaded CSV is evaluated per request",
    }


def _field(row: dict[str, str | None], *names: str) -> str:
    normalized = {
        (key or "").strip().lower().lstrip("\ufeff"): (value or "").strip()
        for key, value in row.items()
    }
    for name in names:
        value = normalized.get(name)
        if value:
            return value
    raise AlertDataError(f"Falta una columna requerida: {' / '.join(names)}.")


def _parse_csv(text: str) -> list[WeeklyObservation]:
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise AlertDataError("El CSV no tiene encabezados.")

    observations = []
    for row_number, row in enumerate(reader, start=2):
        if row_number > MAX_ROWS + 1:
            raise AlertDataError(f"El CSV supera el límite de {MAX_ROWS} filas.")
        try:
            observations.append(
                WeeklyObservation(
                    department=_field(row, "departamento", "provincia", "department"),
                    year=int(_field(row, "anio", "año", "year")),
                    epi_week=int(
                        _field(
                            row,
                            "semana_epi",
                            "semana_epidemiologica",
                            "semana",
                            "epi_week",
                        )
                    ),
                    cases=int(_field(row, "casos", "cases")),
                    temperature_c=float(
                        _field(
                            row,
                            "temperatura",
                            "temperature",
                            "temperature_2m_mean",
                        )
                    ),
                    humidity_pct=float(
                        _field(
                            row,
                            "humedad",
                            "humidity",
                            "relative_humidity_2m_mean",
                        )
                    ),
                )
            )
        except (TypeError, ValueError) as error:
            raise AlertDataError(f"Fila {row_number}: {error}") from error
    return observations


def _evaluate_csv(text: str) -> dict[str, object]:
    result = evaluate_alerts(_parse_csv(text))
    rendered_alerts = []
    for alert in result.alerts:
        rendered_alerts.append(
            {
                **alert_facts_dict(alert),
                "narrative": generate_narrative(alert),
                "disclaimer": (
                    "Alerta estimada por reglas; requiere validación del personal "
                    "de salud y no es un pronóstico oficial."
                ),
            }
        )
    return {
        "cutoff": {"year": result.cutoff_year, "epi_week": result.cutoff_week},
        "assessed_departments": list(result.assessed_departments),
        "alerts": rendered_alerts,
        "data_gaps": list(result.data_gaps),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "detector": "Kaggle rule port; Gemma is narrative-only",
    }


@app.post("/api/v1/alerts/evaluate-csv")
async def evaluate_csv(request: Request) -> dict[str, object]:
    body = await request.body()
    if len(body) > MAX_CSV_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"El archivo supera el límite de {MAX_CSV_BYTES // (1024 * 1024)} MB.",
        )
    try:
        text = body.decode("utf-8-sig")
        return await asyncio.to_thread(_evaluate_csv, text)
    except UnicodeDecodeError as error:
        raise HTTPException(status_code=400, detail="El archivo debe estar codificado en UTF-8.") from error
    except AlertDataError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
