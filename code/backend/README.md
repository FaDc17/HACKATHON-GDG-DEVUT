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

## Gemma narrative adapter

Gemma weights are not installed or downloaded by this service. If
`GEMMA_API_URL` is unset, the API returns a deterministic Spanish template and
marks its source as `plantilla`. To use Gemma, deploy an inference endpoint that
accepts `POST` JSON `{ "prompt": "...", "max_new_tokens": 350 }` and returns
JSON fields `title`, `explanation`, and `recommendation` (or a
`generated_text` field containing that JSON). Configure its full URL in
`GEMMA_API_URL`; keep any bearer token in `GEMMA_API_TOKEN`, never in the app.
Outputs containing unsupported numeric claims are rejected in favor of the
clearly labeled template.

The Kaggle notebook's Gemma model is loaded inside its Kaggle runtime; the
notebook itself is not a network API. A hosted Gemma endpoint must be provided
before the app can claim that its narrative came from Gemma.
