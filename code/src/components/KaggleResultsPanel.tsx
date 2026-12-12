import { useEffect, useMemo, useState, type ReactNode } from "react";
import { rupaApi, type Alert, type Episode, type WeeklyRecord } from "../services/rupaApi";
import "./RupaResults.css";

export function KaggleResultsPanel() {
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [series, setSeries] = useState<WeeklyRecord[] | null>(null);
  const [year, setYear] = useState(2023);
  const [week, setWeek] = useState(9);
  const [department, setDepartment] = useState("Todos");
  const [isPlaying, setIsPlaying] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([rupaApi.alerts(), rupaApi.episodes(), rupaApi.series("", 2010, 2023)])
      .then(([loadedAlerts, loadedEpisodes, loadedSeries]) => {
        if (!active) return;
        setAlerts(loadedAlerts);
        setEpisodes(loadedEpisodes);
        setSeries(loadedSeries);
      })
      .catch(() => active && setError("No se pudieron cargar los CSV históricos incluidos en la aplicación."));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setUpdating(true);
    const timer = window.setTimeout(() => setUpdating(false), 450);
    return () => window.clearTimeout(timer);
  }, [year, week, department]);

  const years = useMemo(() => [...new Set((series ?? []).map((row) => row.anio))].sort((a, b) => b - a), [series]);
  const departments = useMemo(() => [...new Set((series ?? []).map((row) => row.departamento))].sort(), [series]);
  const availableWeeks = useMemo(() => [...new Set((series ?? []).filter((row) => row.anio === year).map((row) => row.semana_epi))].sort((a, b) => a - b), [series, year]);
  const currentRows = useMemo(() => (series ?? []).filter((row) => row.anio === year && row.semana_epi === week), [series, year, week]);
  const visibleRows = useMemo(() => currentRows.filter((row) => department === "Todos" || row.departamento === department), [currentRows, department]);
  const chartDepartment = department === "Todos" ? "LA LIBERTAD" : department;
  const chartRows = useMemo(() => (series ?? []).filter((row) => row.departamento === chartDepartment && row.anio === year).sort((a, b) => a.semana_epi - b.semana_epi), [series, chartDepartment, year]);

  useEffect(() => {
    if (availableWeeks.length && !availableWeeks.includes(week)) setWeek(availableWeeks[0]);
  }, [availableWeeks, week]);

  useEffect(() => {
    if (!isPlaying || !availableWeeks.length) return;
    const timer = window.setInterval(() => setWeek((current) => {
      const index = availableWeeks.indexOf(current);
      return availableWeeks[(index + 1) % availableWeeks.length];
    }), 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, availableWeeks]);

  if (error) return <p className="early-warning-error" role="alert">{error}</p>;
  if (!alerts || !episodes || !series) return <p role="status">Cargando resultados históricos de Kaggle…</p>;

  const detected = episodes.filter((episode) => episode.aviso);
  const scopedEpisodes = episodes.filter((episode) => episode.anio <= year);
  const scopedMissedEpisodes = scopedEpisodes.filter((episode) => !episode.aviso).length;
  const leadTimes = detected.map((episode) => episode.semanas_de_anticipacion).filter((weeks): weeks is number => weeks !== null).sort((a, b) => a - b);
  const middle = Math.floor(leadTimes.length / 2);
  const medianLead = leadTimes.length ? leadTimes.length % 2 ? leadTimes[middle] : (leadTimes[middle - 1] + leadTimes[middle]) / 2 : null;
  const omissionRate = scopedEpisodes.length ? scopedMissedEpisodes / scopedEpisodes.length * 100 : null;
  const currentAlerts = visibleRows.filter((row) => row.alerta);
  const totalCases = visibleRows.reduce((sum, row) => sum + row.casos, 0);
  const previousYear = week === 1 ? year - 1 : year;
  const previousWeek = week === 1 ? 52 : week - 1;
  const previousRows = (series ?? []).filter((row) => row.anio === previousYear && row.semana_epi === previousWeek && (department === "Todos" || row.departamento === department));
  const previousCases = previousRows.reduce((sum, row) => sum + row.casos, 0);
  const weeklyChange = previousRows.length ? totalCases - previousCases : null;
  const savedAlerts = alerts.filter((alert) => alert.anio === year && alert.semana === week);

  return <div className="kaggle-results-panel">
    <div className="early-warning-intro"><span>DETECTOR DEL PROYECTO · EXPLICACIONES DE GEMMA 4 · RESULTADOS DE KAGGLE</span><h2>Sistema de alerta temprana de dengue</h2><p>Explora las alertas y los casos por año, semana epidemiológica y departamento usando los registros incluidos en el proyecto.</p></div>
    <section className="rupa-card"><h3>Consulta de alertas</h3><div className="early-warning-filters">
      <label>Año<select value={year} onChange={(event) => { setIsPlaying(false); setYear(Number(event.target.value)); }}>{years.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>Semana epidemiológica<select value={week} onChange={(event) => { setIsPlaying(false); setWeek(Number(event.target.value)); }}>{availableWeeks.map((value) => <option key={value} value={value}>Semana {value}</option>)}</select></label>
      <label>Departamento<select value={department} onChange={(event) => setDepartment(event.target.value)}><option value="Todos">Todos</option>{departments.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
    </div>
    <div className="early-warning-playback"><button type="button" className={isPlaying ? "playing" : ""} aria-pressed={isPlaying} onClick={() => setIsPlaying((playing) => !playing)}><span>{isPlaying ? "\u23F8" : "\u25B6"}</span>{isPlaying ? "Pausar recorrido" : "Reproducir semanas"}</button><small>Avanza por las {availableWeeks.length} semanas de {year}; las cifras y el grafico usan los CSV del proyecto.</small></div>
    <div className={`early-warning-live-metrics ${updating ? "period-updating" : ""}`}>
      <MetricCard label="Estado del detector" caption={`Semana ${week} / ${year}`}><strong className="metric-number">{currentAlerts.length ? <AnimatedValue value={currentAlerts.length}/> : "Sin alerta"}</strong></MetricCard>
      <MetricCard label="Departamentos con datos" caption={department === "Todos" ? "En el corte seleccionado" : department}><strong className="metric-number"><AnimatedValue value={visibleRows.length}/></strong></MetricCard>
      <MetricCard label="Casos registrados" caption={`Semana ${week} / ${year}`}><strong className="metric-number"><AnimatedValue value={totalCases}/></strong></MetricCard>
      <MetricCard label="Cambio semanal" caption={weeklyChange === null ? "Sin semana anterior disponible" : `vs. semana ${previousWeek}`}><strong className={`metric-number ${weeklyChange !== null && weeklyChange > 0 ? "metric-increase" : weeklyChange !== null && weeklyChange < 0 ? "metric-decrease" : ""}`}>{weeklyChange === null ? "s/d" : <AnimatedValue value={weeklyChange} signed/>}</strong></MetricCard>
    </div>
    <p className="early-warning-data-footnote">Serie completa: {series.length.toLocaleString("es-PE")} filas semanales / {episodes.length} episodios historicos evaluados.</p></section>

    <section className={`gemma-analysis-status ${updating ? "is-updating" : ""}`} aria-live="polite"><span className="gemma-status-indicator" aria-hidden="true"/><strong className="gemma-provider-badge">✦ Gemma 4</strong><div><strong>{updating ? "Actualizando datos del período…" : savedAlerts.length ? "Explicación de Kaggle disponible" : "Sin explicación guardada para este corte"}</strong><p>{updating ? `Consultando los registros de la semana ${week} de ${year}.` : savedAlerts.length ? `Esta explicación fue generada por Gemma 4 en Kaggle para la semana ${week} de ${year}. Los selectores actualizan los datos y el gráfico.` : `El detector encontró ${currentAlerts.length} alertas en semana ${week} de ${year}. Gemma 4 no tiene una explicación guardada para este período.`}</p></div><span className="gemma-period-tag">SE {week} · {year}</span></section>
    <div className="rupa-alert-results">{currentAlerts.length ? currentAlerts.map((row) => {
      const saved = savedAlerts.find((alert) => alert.departamento === row.departamento);
      const ratio = row.veces_la_mediana ?? (row.casos / Math.max(row.mediana ?? 0, 1));
      const severity = saved?.severidad ?? (ratio > 3 ? "grave" : ratio >= 2 ? "moderada" : "leve");
      const increase = row.anio === year && row.semana_epi === week ? currentTrend(series, row.departamento, year, week) : 0;
      const explanation = saved?.explicacion ?? `En la semana ${week} de ${year} se registraron ${row.casos} casos, ${ratio.toFixed(2)} veces la mediana histórica de ${row.mediana ?? "s/d"}.${increase >= 2 ? ` Los casos aumentaron durante ${increase} semanas consecutivas.` : ""}${row.humedad !== null ? ` La humedad registrada fue ${row.humedad.toFixed(1)}%.` : ""}`;
      const recommendation = saved?.recomendacion ?? (row.brote_ya_en_curso ? "Priorizar la respuesta local y el control de criaderos, y reforzar la atención de personas con síntomas." : "Mantener vigilancia y reforzar el control de criaderos del mosquito en las zonas afectadas.");
      return <article className={`rupa-alert-card severity-${severity}`} key={`${row.departamento}-${row.anio}-${row.semana_epi}`}>
        <header><div><span>RUPA UNQUY · {row.departamento} · {year} · SEMANA {week}</span><h3>{saved?.titulo ?? `${row.departamento}: ${row.brote_ya_en_curso ? "Alerta por brote en curso" : "Alerta temprana por aumento de casos"}`}</h3></div><b>{severity.toUpperCase()}</b></header>
        <div className="rupa-alert-metrics"><div><span>Casos semanales</span><strong>{row.casos}</strong></div><div><span>Mediana histórica</span><strong>{row.mediana ?? "s/d"}</strong></div><div><span>Veces la mediana</span><strong>{ratio.toFixed(2)}×</strong></div><div><span>Confianza</span><strong>{saved?.confianza ?? row.confianza ?? "s/d"}</strong></div></div>
        <p className="rupa-signal">{row.brote_ya_en_curso ? "Brote ya en curso" : "Señales de alerta detectadas"}</p><h4>{saved ? "Explicación de Gemma 4 (resultado guardado)" : "Lectura de los datos"}</h4><p>{explanation}</p><h4>Recomendación</h4><p>{recommendation}</p>
      </article>;
    }) : <section className="rupa-card"><h3>Sin alertas para esta semana</h3><p>El detector incluido no marcó alertas en los registros de la semana {week} de {year}. Puedes cambiar la semana o el año para revisar otro período.</p></section>}</div>

    <section className="rupa-card"><h3>Evaluación retrospectiva 2010–2023</h3><div className="rupa-backtest-metrics"><div><span>Episodios evaluados</span><strong>{episodes.length}</strong></div><div><span>Episodios detectados</span><strong>{detected.length}</strong></div><div><span>Cobertura de detección</span><strong>{episodes.length ? `${(detected.length / episodes.length * 100).toFixed(1)}%` : "—"}</strong></div><div><span>Anticipación mediana</span><strong>{medianLead === null ? "—" : `${medianLead} semanas`}</strong></div></div><p>Resultados retrospectivos del conjunto de episodios incluido en el proyecto.</p></section>
    <section className={`rupa-card early-warning-error-rate ${omissionRate !== null && omissionRate < 20 ? "within-target" : "above-target"}`}><h3>Porcentaje de error</h3><div className="error-rate-value">{omissionRate === null ? "—" : `${omissionRate.toFixed(1)}%`}</div></section>
    <section className="rupa-card"><h3>RUPA UNQUY · Dengue en {chartDepartment} ({year})</h3><p>Casos y umbral por semana. El marcador indica la semana seleccionada.</p><div className="rupa-chart"><WeeklyHistoryChart rows={chartRows} selectedWeek={week}/></div><div className="rupa-legend"><span>Casos registrados</span><span>Umbral de alerta</span><span>Semanas con alerta</span><span>Semana seleccionada: {week}</span></div></section>
    <p className="historical-data-notice">Las explicaciones de Gemma 4 están guardadas para las alertas originales de Kaggle. Para otras semanas, la lectura y la alerta se construyen con los valores y marcas del CSV del detector.</p>
  </div>;
}

function MetricCard({ label, caption, children }: { label: string; caption: string; children: ReactNode }) {
  return <div className="early-warning-metric-card"><span>{label}</span>{children}<small>{caption}</small></div>;
}

function AnimatedValue({ value, signed = false }: { value: number; signed?: boolean }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const start = display;
    const startedAt = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min((now - startedAt) / 650, 1);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(start + (value - start) * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const formatted = display.toLocaleString("es-PE");
  return <span className="animated-metric-value">{signed && display > 0 ? "+" : signed && display < 0 ? "−" : ""}{signed ? Math.abs(display).toLocaleString("es-PE") : formatted}</span>;
}

function currentTrend(series: WeeklyRecord[], department: string, year: number, week: number) {
  const rows = series.filter((row) => row.departamento === department && row.anio === year && row.semana_epi <= week).sort((a, b) => a.semana_epi - b.semana_epi);
  let count = 1;
  for (let i = rows.length - 1; i > 0 && rows[i].casos > rows[i - 1].casos; i--) count++;
  return count;
}

function WeeklyHistoryChart({ rows, selectedWeek }: { rows: WeeklyRecord[]; selectedWeek: number }) {
  if (!rows.length) return <p>No hay registros para este departamento y año.</p>;
  const width = 720, height = 300, left = 48, right = 18, top = 18, bottom = 42;
  const max = Math.max(1, ...rows.flatMap((row) => [row.casos, row.umbral ?? 0]));
  const x = (i: number) => left + i * (width - left - right) / Math.max(rows.length - 1, 1);
  const y = (value: number) => height - bottom - value * (height - top - bottom) / max;
  const cases = rows.map((row, i) => `${x(i)},${y(row.casos)}`).join(" ");
  const threshold = rows.map((row, i) => `${x(i)},${y(row.umbral ?? row.mediana ?? 0)}`).join(" ");
  const highlighted = rows.findIndex((row) => row.semana_epi === selectedWeek);
  return <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Evolución semanal de dengue en ${rows[0].departamento} en ${rows[0].anio}`}>
    {[0, .25, .5, .75, 1].map((fraction) => { const value = Math.round(max * fraction); const yy = y(value); return <g key={fraction}><line x1={left} x2={width-right} y1={yy} y2={yy} stroke="#e5eaf0"/><text x={left-8} y={yy+4} textAnchor="end">{value}</text></g>; })}
    <polyline points={threshold} fill="none" stroke="#e69a38" strokeDasharray="6 4" strokeWidth="2"/><polyline points={cases} fill="none" stroke="#248a75" strokeWidth="2.5"/>
    {rows.map((row, i) => row.alerta ? <circle key={row.semana_epi} cx={x(i)} cy={y(row.casos)} r="4.5" fill="#df4549"><title>Semana {row.semana_epi}: {row.casos} casos, alerta</title></circle> : null)}
    {highlighted >= 0 && <><line x1={x(highlighted)} x2={x(highlighted)} y1={top} y2={height-bottom} stroke="#7352b4" strokeDasharray="4 4"/><circle cx={x(highlighted)} cy={y(rows[highlighted].casos)} r="7" fill="#7352b4" stroke="white" strokeWidth="2"/><text x={x(highlighted)} y={y(rows[highlighted].casos)-12} textAnchor="middle" fontSize="11" fill="#7352b4">SE {selectedWeek}</text></>}
    <text x={left} y={height-12}>1</text><text x={width-right} y={height-12} textAnchor="end">{rows.at(-1)?.semana_epi}</text><text x={width/2} y={height-1} textAnchor="middle">Semana epidemiológica</text>
  </svg>;
}
