# Rupa Unquy alert API

This Render-ready API ports the deterministic rule detector from the Kaggle
notebook. Gemma is optional and is only called to phrase an alert; it never
calculates thresholds, signals, severity, or recommendations.

## Input data

The API is stateless. It evaluates a CSV on each request and does not store or
claim to provide current alerts until an operator uploads an up-to-date export.
Export the notebook's weekly `df` from Kaggle with:

```python
df.to_csv("/kaggle/working/casos_clima_semanales.csv", index=False)
```

Upload that CSV from the administrator's **Alertas tempranas** screen. Supported
column names include the notebook's `provincia`, `anio`, `semana_epi`, `casos`,
`temperatura`, and `humedad`. All departments must have a common latest week,
ten complete years of weekly history, and four consecutive weeks of recent
observations. Missing history is reported as a data gap rather than treated as
zero cases.

The detector follows the notebook:

- Case anomaly: cases are greater than `max(historical median * 1.5, 20)`.
- Trend: cases rise strictly in each of the last three weekly intervals.
- Climate: current temperature is at least the same-week historical mean, or
  both temperature and humidity meet their lower-quartile thresholds derived
  from historical anomalous weeks (falling back to all historical weeks when
  there are fewer than 15).
- Alert: all three signals must be true.
- Severity: ratio below 2 is `leve`, 2 through 3 is `moderada`, and above 3 is
  `grave`.

The backtest figures are presented as Kaggle notebook results, not independent
validation: it reports 19 of 28 outbreaks alerted with a median lead of five
weeks and no alert weeks in 2018. The same notebook reports 47 alert weeks
without an outbreak in the following eight weeks over the full evaluation
period, and six alert weeks in Lambayeque in 2019. These are weekly false-alert
counts, not unique outbreak counts. The eight-week window is used to score the
backtest; the live detector returns a current-week alert, not a forecasted
outbreak date or a guaranteed number of weeks of lead time.

## Deploy on Render

Create a Render Blueprint from the repository root using `render.yaml`. The
service exposes:

- `GET /health`
- `POST /api/v1/alerts/evaluate-csv` with a UTF-8 CSV body and
  `Content-Type: text/csv`

Set `ALLOWED_ORIGINS` to the exact web-app origins that will call this API. Set
`VITE_EARLY_WARNING_API_URL` on the frontend build to the base URL Render
assigns to the API service, then rebuild/redeploy the frontend.

## Run the alert API with Gemma 4 locally

Install Ollama, then run `ollama pull gemma4:e4b`. The model needs several GB
of disk and memory; inference runs on the computer hosting the API. Copy
`env.example` to `.env`, keep `OLLAMA_URL` at
`http://127.0.0.1:11434/api/generate`, and set `OLLAMA_MODEL=gemma4:e4b`.
From this directory install Python dependencies with
`python -m pip install -r requirements.txt`, then start the API with
`uvicorn app:app --reload --port 8000 --env-file .env`. Start Ollama separately
with `ollama serve`. Set `VITE_EARLY_WARNING_API_URL=http://localhost:8000` in
`code/env.example` (or the frontend environment) and start Vite.

The dashboard evaluates the bundled historical series through week 9 of 2023
by default; an uploaded Kaggle CSV can replace it. Python calculates the
statistical alert. Gemma 4 only writes its title, explanation, and
recommendation. Numeric claims are checked against the calculated facts. If
Ollama is unavailable or its output fails validation, the API labels its
deterministic fallback as `plantilla`.

For a hosted deployment, configure `GEMMA_API_URL` and, if required,
`GEMMA_API_TOKEN` on the backend with an inference endpoint serving Gemma 4.
Never put those credentials in frontend variables. The Kaggle notebook's
Gemma weights are not an inference API, and the Render alert service does not
download or host model weights itself.

## Import the three Rupa CSVs into Neon

The frontend can display the bundled historical CSVs without Neon. To also load them into the
separate `rupa_*` PostgreSQL tables, set `DATABASE_URL` for the Node service and run
`npm run import:rupa` from `code/backend`. It reads the three CSVs from the repository root,
validates their columns and keys, and uses upserts inside one transaction. It does not truncate
or alter the existing citizen-report tables.
