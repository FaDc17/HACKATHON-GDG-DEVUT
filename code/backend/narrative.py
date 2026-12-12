from __future__ import annotations

import json
import os
import re
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from alert_engine import AlertFacts, alert_facts_dict


NUMBER_PATTERN = re.compile(r"\d+(?:[.,]\d+)?")


def _template(alert: AlertFacts) -> dict[str, str]:
    temperature = f"{alert.temperature_vs_normal_c:+.1f}".replace(".", ",")
    median_value = f"{alert.historical_median:g}".replace(".", ",")
    ratio_value = f"{alert.cases_ratio:g}".replace(".", ",")
    outbreak = (
        " La regla también identifica que la carga alta ya está en curso."
        if alert.outbreak_in_progress
        else ""
    )
    recommendations = {
        "leve": (
            "Mantener vigilancia reforzada y priorizar el control de criaderos "
            "del mosquito transmisor."
        ),
        "moderada": (
            "Intensificar el control del vector y la vigilancia de personas con fiebre."
        ),
        "grave": (
            "Activar una respuesta inmediata, reforzar el control de criaderos "
            "y asegurar la atención temprana de personas con fiebre."
        ),
    }
    return {
        "title": f"Alerta {alert.severity} en {alert.department}: aumento sostenido de casos",
        "explanation": (
            f"Se registraron {alert.cases} casos frente a una mediana histórica "
            f"de {median_value} ({ratio_value} veces la mediana). Los casos subieron "
            f"durante {alert.rising_weeks} semanas consecutivas y la temperatura está "
            f"{temperature} °C respecto a lo normal, con {alert.humidity_pct:g} % "
            f"de humedad.{outbreak}"
        ),
        "recommendation": recommendations[alert.severity],
    }


def _prompt(alert: AlertFacts) -> str:
    facts = {
        "zona": alert.department,
        "semana_epidemiologica": alert.epi_week,
        "casos_semana": alert.cases,
        "mediana_historica": alert.historical_median,
        "veces_la_mediana": alert.cases_ratio,
        "semanas_de_aumento_seguidas_minimo": alert.rising_weeks,
        "temperatura_vs_normal_C": alert.temperature_vs_normal_c,
        "humedad_pct": alert.humidity_pct,
        "severidad": alert.severity,
        "confianza": alert.confidence,
        "brote_ya_en_curso": alert.outbreak_in_progress,
    }
    return (
        "Escribe en español claro para personal de salud pública. "
        "Usa solo las cifras de los datos, no inventes años ni comparaciones. "
        "No indiques tratamientos médicos. Si brote_ya_en_curso es true, "
        "aclara que no es una alerta previa al inicio del brote. "
        "La recomendación debe coincidir con la severidad: leve, vigilancia "
        "reforzada; moderada, intensificar control del vector; grave, respuesta "
        "inmediata. Devuelve únicamente JSON con title, explanation y "
        "recommendation. La explicación debe citar las señales que activaron "
        "la alerta en 2 o 3 frases.\nDATOS:\n"
        + json.dumps(facts, ensure_ascii=False)
    )


def _validated_narrative(value: Any, alert: AlertFacts) -> dict[str, str]:
    if not isinstance(value, dict):
        raise ValueError("Gemma no devolvió un objeto JSON.")
    fields = ("title", "explanation", "recommendation")
    if any(not isinstance(value.get(field), str) or not value[field].strip() for field in fields):
        raise ValueError("La respuesta de Gemma no contiene los tres textos requeridos.")

    facts = alert_facts_dict(alert)
    permitted = [
        abs(float(number))
        for number in facts.values()
        if isinstance(number, (int, float)) and not isinstance(number, bool)
    ]
    text = " ".join(value[field] for field in fields)
    unsupported = [
        number
        for raw in NUMBER_PATTERN.findall(text)
        if not any(
            abs((number := float(raw.replace(",", "."))) - allowed) < 0.051
            for allowed in permitted
        )
    ]
    if unsupported:
        raise ValueError("La respuesta de Gemma incluyó cifras no respaldadas por la alerta.")
    return {field: value[field].strip() for field in fields}


def generate_narrative(alert: AlertFacts) -> dict[str, str | None]:
    endpoint = os.getenv("GEMMA_API_URL", "").strip()
    if not endpoint:
        ollama_url = os.getenv("OLLAMA_URL", "").strip()
        if ollama_url:
            model = os.getenv("OLLAMA_MODEL", "gemma4:e4b").strip()
            body = json.dumps(
                {"model": model, "prompt": _prompt(alert), "stream": False, "format": "json", "options": {"num_predict": 350}},
                ensure_ascii=False,
            ).encode("utf-8")
            try:
                request = Request(ollama_url, data=body, headers={"Content-Type": "application/json"}, method="POST")
                with urlopen(request, timeout=90) as response:
                    result = json.loads(response.read().decode("utf-8"))
                payload = json.loads(result["response"])
                narrative = _validated_narrative(payload, alert)
                return {**narrative, "source": f"Gemma 4 ({model})", "warning": None}
            except (HTTPError, URLError, TimeoutError, json.JSONDecodeError, KeyError, ValueError):
                return {
                    **_template(alert),
                    "source": "plantilla",
                    "warning": "Gemma 4 no respondió con un texto válido; se muestra una plantilla y la alerta conserva sus cifras verificadas.",
                }
        return {
            **_template(alert),
            "source": "plantilla",
            "warning": "No se configuró Gemma 4. Define GEMMA_API_URL o inicia Ollama y configura OLLAMA_URL.",
        }

    body = json.dumps(
        {"prompt": _prompt(alert), "max_new_tokens": 350},
        ensure_ascii=False,
    ).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    token = os.getenv("GEMMA_API_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = Request(endpoint, data=body, headers=headers, method="POST")
    try:
        with urlopen(request, timeout=15) as response:
            payload = json.loads(response.read().decode("utf-8"))
        if isinstance(payload, dict) and isinstance(payload.get("generated_text"), str):
            payload = json.loads(payload["generated_text"])
        narrative = _validated_narrative(payload, alert)
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError, ValueError):
        return {
            **_template(alert),
            "source": "plantilla",
            "warning": (
                "Gemma no pudo entregar un texto válido; se muestra una plantilla "
                "determinista y la alerta conserva sus cifras verificadas."
            ),
        }

    return {**narrative, "source": "Gemma", "warning": None}
