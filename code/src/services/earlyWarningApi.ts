export type EarlyWarningAlert = {
  department: string;
  year: number;
  epi_week: number;
  cases: number;
  historical_median: number;
  cases_ratio: number;
  alert_threshold: number;
  temperature_vs_normal_c: number;
  humidity_pct: number;
  rising_weeks: number;
  severity: "leve" | "moderada" | "grave";
  confidence: "moderada" | "alta";
  outbreak_in_progress: boolean;
  narrative: {
    title: string;
    explanation: string;
    recommendation: string;
    source: string;
    warning: string | null;
  };
  disclaimer: string;
};

export type EarlyWarningEvaluation = {
  cutoff: {
    year: number;
    epi_week: number;
  };
  assessed_departments: string[];
  alerts: EarlyWarningAlert[];
  data_gaps: string[];
  generated_at: string;
  detector: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isEarlyWarningAlert(value: unknown): value is EarlyWarningAlert {
  if (!isRecord(value) || !isRecord(value.narrative)) return false;
  const narrative = value.narrative;
  return (
    typeof value.department === "string" &&
    typeof value.year === "number" &&
    typeof value.epi_week === "number" &&
    typeof value.cases === "number" &&
    typeof value.historical_median === "number" &&
    typeof value.cases_ratio === "number" &&
    typeof value.alert_threshold === "number" &&
    typeof value.temperature_vs_normal_c === "number" &&
    typeof value.humidity_pct === "number" &&
    typeof value.rising_weeks === "number" &&
    (value.severity === "leve" || value.severity === "moderada" || value.severity === "grave") &&
    (value.confidence === "moderada" || value.confidence === "alta") &&
    typeof value.outbreak_in_progress === "boolean" &&
    typeof narrative.title === "string" &&
    typeof narrative.explanation === "string" &&
    typeof narrative.recommendation === "string" &&
    typeof narrative.source === "string" &&
    (typeof narrative.warning === "string" || narrative.warning === null) &&
    typeof value.disclaimer === "string"
  );
}

function isEvaluation(value: unknown): value is EarlyWarningEvaluation {
  return (
    isRecord(value) &&
    isRecord(value.cutoff) &&
    typeof value.cutoff.year === "number" &&
    typeof value.cutoff.epi_week === "number" &&
    Array.isArray(value.assessed_departments) &&
    value.assessed_departments.every((name) => typeof name === "string") &&
    Array.isArray(value.alerts) &&
    value.alerts.every(isEarlyWarningAlert) &&
    Array.isArray(value.data_gaps) &&
    value.data_gaps.every((gap) => typeof gap === "string") &&
    typeof value.generated_at === "string" &&
    typeof value.detector === "string"
  );
}

export async function evaluateKaggleCsv(
  csv: string,
  signal?: AbortSignal,
): Promise<EarlyWarningEvaluation> {
  const configuredUrl = import.meta.env.VITE_EARLY_WARNING_API_URL?.trim();
  const apiUrl = (configuredUrl || (import.meta.env.DEV ? "http://localhost:8000" : "")).replace(/\/+$/, "");
  if (!apiUrl) {
    throw new Error(
      "El servicio de alertas no está configurado. Define VITE_EARLY_WARNING_API_URL en el build web.",
    );
  }

  const response = await fetch(`${apiUrl}/api/v1/alerts/evaluate-csv`, {
    method: "POST",
    headers: { "Content-Type": "text/csv; charset=utf-8" },
    body: csv,
    signal,
  });

  if (!response.ok) {
    let detail = `El servicio respondió ${response.status}.`;
    try {
      const error: unknown = await response.json();
      if (isRecord(error) && typeof error.detail === "string") {
        detail = error.detail;
      }
    } catch (parseError) {
      if (parseError instanceof Error && parseError.name !== "SyntaxError") {
        throw parseError;
      }
    }
    throw new Error(detail);
  }

  const result: unknown = await response.json();
  if (!isEvaluation(result)) {
    throw new Error("El servicio devolvió un resultado de alertas con formato no válido.");
  }
  return result;
}
