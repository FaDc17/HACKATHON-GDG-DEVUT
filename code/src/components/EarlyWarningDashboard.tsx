import { useEffect, useState } from "react";
import {
  evaluateKaggleCsv,
  type EarlyWarningAlert,
  type EarlyWarningEvaluation,
} from "../services/earlyWarningApi";
import "./EarlyWarningDashboard.css";

const API_CONFIGURED = Boolean(import.meta.env.VITE_EARLY_WARNING_API_URL?.trim() || import.meta.env.DEV);

function AlertCard({ alert }: { alert: EarlyWarningAlert }) {
  return (
    <article className={`early-alert-card severity-${alert.severity}`}>
      <header>
        <div>
          <span>
            {alert.department} · {alert.year} · Semana epidemiológica {alert.epi_week}
          </span>
          <h3>{alert.narrative.title}</h3>
        </div>
        <strong className={`severity-badge severity-${alert.severity}`}>{alert.severity}</strong>
      </header>
      <p>{alert.narrative.explanation}</p>
      <dl className="alert-facts">
        <div>
          <dt>Casos / mediana histórica</dt>
          <dd>
            {alert.cases} / {alert.historical_median} ({alert.cases_ratio}×)
          </dd>
        </div>
        <div>
          <dt>Temperatura vs. normal</dt>
          <dd>
            {alert.temperature_vs_normal_c > 0 ? "+" : ""}
            {alert.temperature_vs_normal_c} °C
          </dd>
        </div>
        <div>
          <dt>Humedad</dt>
          <dd>{alert.humidity_pct} %</dd>
        </div>
        <div>
          <dt>Señales</dt>
          <dd>3 semanas subiendo · clima favorable</dd>
        </div>
      </dl>
      {alert.outbreak_in_progress && (
        <p className="outbreak-in-progress">
          La regla indica que la carga alta ya está en curso; esta no es una alerta previa al brote.
        </p>
      )}
      <div className="alert-recommendation">
        <b>Recomendación</b>
        <p>{alert.narrative.recommendation}</p>
      </div>
      <footer>
        <span>
          Confianza de las señales: {alert.confidence} · Texto: {alert.narrative.source}
        </span>
        <small>{alert.disclaimer}</small>
      </footer>
      {alert.narrative.warning && (
        <p className="narrative-warning" role="status">
          {alert.narrative.warning}
        </p>
      )}
    </article>
  );
}

export function EarlyWarningDashboard() {
  const [file, setFile] = useState<File | null>(null);
  const [evaluation, setEvaluation] = useState<EarlyWarningEvaluation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bundledCsv, setBundledCsv] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/alert-evaluation.csv")
      .then((response) => {
        if (!response.ok) throw new Error("CSV integrado no disponible");
        return response.text();
      })
      .then((csv) => active && setBundledCsv(csv))
      .catch(() => active && setBundledCsv(""));
    return () => { active = false; };
  }, []);

  const evaluate = async () => {
    if (!file && !bundledCsv) {
      setError("No se encontró la serie integrada. Selecciona un CSV semanal exportado desde Kaggle.");
      return;
    }
    setBusy(true);
    setError("");
    setEvaluation(null);
    try {
      const csv = file ? await file.text() : bundledCsv;
      const result = await evaluateKaggleCsv(csv);
      setEvaluation(result);
    } catch (evaluationError) {
      setError(
        evaluationError instanceof Error
          ? evaluationError.message
          : "No se pudo evaluar el archivo. Inténtalo nuevamente.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="early-warning-dashboard">
      <div className="early-warning-intro">
        <span>DETECCIÓN DETERMINISTA · GEMMA SOLO REDACTA</span>
        <h2>Alertas tempranas de dengue</h2>
        <p>
          El detector combina anomalía frente a la mediana de diez años, tres aumentos semanales
          consecutivos y condiciones climáticas favorables. El resultado corresponde a la última
          semana común del archivo cargado.
        </p>
        {bundledCsv && <p className="selected-data-file">Serie integrada: 2010–semana 9 de 2023. El archivo de Kaggle puede sustituirla al cargar otro CSV.</p>}
      </div>

      <div className="backtest-summary">
        <b>Validación reportada por el notebook Kaggle</b>
        <div className="backtest-metrics">
          <span>
            <strong>19 / 28</strong> brotes con aviso
          </span>
          <span>
            <strong>5 semanas</strong> de anticipación mediana
          </span>
          <span>
            <strong>0</strong> semanas con alerta en 2018
          </span>
        </div>
        <small>
          Backtest 2010–2023 en 5 departamentos. El notebook también cuenta 47 semanas con alertas
          que no precedieron un brote en 8 semanas durante todo el periodo (incluidas 6 en
          Lambayeque en 2019). No es validación independiente ni desempeño en tiempo real.
        </small>
      </div>

      <div className="weekly-data-import">
        <label htmlFor="kaggle-weekly-csv">
          CSV semanal de casos y clima exportado desde Kaggle
        </label>
        <input
          id="kaggle-weekly-csv"
          type="file"
          accept=".csv,text/csv"
          disabled={!API_CONFIGURED || busy}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setEvaluation(null);
            setError("");
          }}
        />
        <p>
          Exporta el dataframe semanal del notebook como CSV. Debe incluir departamento/provincia,
          año, semana epidemiológica, casos, temperatura y humedad, con diez años completos de
          historia y cuatro semanas recientes.
        </p>
        {!API_CONFIGURED && (
          <p className="service-not-configured" role="status">
            Falta configurar VITE_EARLY_WARNING_API_URL con la URL del servicio de Render.
          </p>
        )}
        {file && <span className="selected-data-file">{file.name}</span>}
        <button
          className="primary"
          type="button"
          onClick={() => void evaluate()}
          disabled={!API_CONFIGURED || busy || (!file && !bundledCsv)}
        >
          {busy ? "Evaluando datos…" : file ? "Evaluar CSV seleccionado" : "Evaluar serie integrada"}
        </button>
      </div>

      {error && (
        <p className="early-warning-error" role="alert">
          {error}
        </p>
      )}

      {evaluation && (
        <div className="early-warning-results" aria-live="polite">
          <header>
            <div>
              <span>Resultados del archivo cargado</span>
              <h3>
                Corte: {evaluation.cutoff.year} · Semana {evaluation.cutoff.epi_week}
              </h3>
            </div>
            <b>{evaluation.alerts.length} alertas</b>
          </header>
          <p className="historical-data-notice">
            Esto refleja los datos del CSV, no necesariamente la semana epidemiológica actual.
          </p>
          {evaluation.data_gaps.length > 0 && (
            <div className="alert-data-gaps" role="status">
              <b>Departamentos sin datos suficientes</b>
              <ul>
                {evaluation.data_gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </div>
          )}
          {evaluation.alerts.length > 0 ? (
            evaluation.alerts.map((alert) => (
              <AlertCard
                key={`${alert.department}-${alert.year}-${alert.epi_week}`}
                alert={alert}
              />
            ))
          ) : (
            <p className="no-early-alerts">
              No se activaron alertas para los departamentos evaluados en este corte. Esto no
              significa por sí solo que el riesgo sea nulo.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
