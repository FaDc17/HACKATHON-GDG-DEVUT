import { useEffect, useMemo, useState } from "react";
import InteractiveMap from "./InteractiveMap";
import { EarlyWarningDashboard } from "./EarlyWarningDashboard";
import { rupaApi, type Alert, type Episode, type WeeklyRecord } from "../services/rupaApi";
import "./RupaViews.css";
import "./RupaResults.css";

const departments = ["LA LIBERTAD", "LAMBAYEQUE", "LIMA", "PIURA", "TUMBES"];
function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null); const [error, setError] = useState("");
  useEffect(() => { let active = true; load().then((v) => active && setData(v)).catch(() => active && setError("No se pudieron cargar los archivos historicos integrados.")); return () => { active = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, error };
}
function HistoricalNotice() { return <p className="historical-note">Datos experimentales históricos. Último corte disponible: semana epidemiológica 9 de 2023. No es información en tiempo real ni pronóstico oficial.</p>; }
export function RiskView({ go }: { go: (s: "home" | "trends") => void }) {
  const alerts = useLoad<Alert[]>(rupaApi.alerts, []);
  const allWeekly = useLoad<WeeklyRecord[]>(() => rupaApi.series("", 2010, 2023), []);
  const episodes = useLoad<Episode[]>(rupaApi.episodes, []);
  const weekly = useMemo(() => allWeekly.data?.filter((row) => row.anio === 2023 && row.semana_epi === 9) ?? [], [allWeekly.data]);
  const historicalSeries = useMemo(() => allWeekly.data?.filter((row) => row.departamento === "LA LIBERTAD" && row.anio === 2023) ?? [], [allWeekly.data]);
  const [department, setDepartment] = useState("PIURA");
  return <div className="phone-page"><header className="mobile-header"><button className="icon-btn" onClick={() => go("home")}>‹</button><h1>Mapa de riesgo</h1></header><div className="screen-content rupa-view"><HistoricalNotice/>
    {allWeekly.error && <p role="alert">{allWeekly.error}</p>}{alerts.error && <p role="alert">{alerts.error}</p>}
    <section className="rupa-card"><h3>Datos cargados desde Kaggle</h3><div className="rupa-backtest-metrics"><div><span>Alertas</span><strong>{alerts.data?.length ?? "—"}</strong></div><div><span>Registros semanales</span><strong>{allWeekly.data?.length.toLocaleString("es-PE") ?? "—"}</strong></div><div><span>Episodios historicos</span><strong>{episodes.data?.length ?? "—"}</strong></div></div></section>
    <InteractiveMap riskRecords={weekly}/>
    <label className="rupa-filter">Departamento<select value={department} onChange={(e) => setDepartment(e.target.value)}>{departments.map((d) => <option key={d}>{d}</option>)}</select></label>
    {alerts.data && <KaggleAlertResults alerts={alerts.data} episodes={episodes.data ?? []} series={historicalSeries} onDepartmentSelect={setDepartment} />}
    <section className="rupa-card"><h3>Generar alertas desde la serie de Kaggle</h3><p>Las reglas estadísticas calculan las alertas. Gemma redacta la explicación y recomendación cuando el servicio Gemma 4 está conectado.</p><EarlyWarningDashboard/></section>
    <section className="rupa-card"><h3>Historial retrospectivo</h3><p>{episodes.data?.length ?? "—"} episodios; {episodes.data?.filter((e) => e.aviso).length ?? "—"} con alerta emitida.</p><div className="rupa-table-wrap"><table><thead><tr><th>Departamento</th><th>Año</th><th>Semana inicio</th><th>Casos</th><th>Alerta</th><th>Anticipación</th></tr></thead><tbody>{episodes.data?.map((e, i) => <tr key={`${e.departamento}-${e.anio}-${e.semana_inicio}-${i}`}><td>{e.departamento}</td><td>{e.anio}</td><td>{e.semana_inicio}</td><td>{e.casos_esa_semana}</td><td>{e.aviso ? "Sí" : "No"}</td><td>{e.semanas_de_anticipacion ?? "—"}</td></tr>)}</tbody></table></div></section>
  </div></div>;
}
function KaggleAlertResults({ alerts, episodes, series, onDepartmentSelect }: { alerts: Alert[]; episodes: Episode[]; series: WeeklyRecord[]; onDepartmentSelect: (department: string) => void }) {
  const detected = episodes.filter((episode) => episode.aviso);
  const leadTimes = detected.map((episode) => episode.semanas_de_anticipacion).filter((weeks): weeks is number => weeks !== null).sort((a, b) => a - b);
  const middle = Math.floor(leadTimes.length / 2);
  const medianLead = leadTimes.length ? leadTimes.length % 2 ? leadTimes[middle] : (leadTimes[middle - 1] + leadTimes[middle]) / 2 : null;
  return <>
    <section className="rupa-alert-results"><header><div><span>RESULTADOS HISTORICOS DE KAGGLE</span><h2>Sistema de alerta temprana de dengue</h2><p>Python detecto las alertas y Gemma 4 genero las explicaciones y recomendaciones previamente.</p></div><button type="button" onClick={() => onDepartmentSelect("LA LIBERTAD")}>Ver en el mapa</button></header>
      {alerts.map((alert) => <article className={`rupa-alert-card severity-${alert.severidad}`} key={`${alert.departamento}-${alert.anio}-${alert.semana}`}>
        <header><div><span>RUPA UNQUY · {alert.departamento} · {alert.anio} · SEMANA {alert.semana}</span><h3>{alert.titulo}</h3></div><b>{alert.severidad.toUpperCase()}</b></header>
        <div className="rupa-alert-metrics"><div><span>Casos semanales</span><strong>{alert.casos_semana}</strong></div><div><span>Mediana historica</span><strong>{alert.mediana_historica}</strong></div><div><span>Veces la mediana</span><strong>{alert.veces_la_mediana.toFixed(2)}x</strong></div><div><span>Confianza</span><strong>{alert.confianza || "s/d"}</strong></div></div>
        <p className="rupa-signal">{alert.brote_ya_en_curso ? "Brote ya en curso" : "Senales de alerta detectadas"}</p><h4>Explicacion de Gemma 4</h4><p>{alert.explicacion}</p><h4>Recomendacion</h4><p>{alert.recomendacion}</p><small className="rupa-alert-disclaimer">Aviso: {alert.aviso}</small>
      </article>)}
    </section>
    <section className="rupa-card"><h3>Evaluacion retrospectiva 2010-2023</h3><div className="rupa-backtest-metrics"><div><span>Brotes evaluados</span><strong>{episodes.length || "—"}</strong></div><div><span>Brotes con alerta</span><strong>{episodes.length ? detected.length : "—"}</strong></div><div><span>Cobertura de deteccion</span><strong>{episodes.length ? `${(detected.length / episodes.length * 100).toFixed(1)}%` : "—"}</strong></div><div><span>Mediana de anticipacion</span><strong>{medianLead === null ? "—" : `${medianLead} semanas`}</strong></div></div><p>Resultados retrospectivos del notebook Kaggle; no representan validacion independiente ni riesgo actual.</p></section>
    <section className="rupa-card"><h3>RUPA UNQUY | Dengue en La Libertad (2023)</h3><p>Casos por semana, umbral de alerta y semanas marcadas por el detector. La estrella indica la alerta mostrada de la semana 9.</p><div className="rupa-chart"><RetrospectiveChart rows={series}/></div><div className="rupa-legend"><span>Casos registrados</span><span>Umbral de alerta</span><span>Semanas con alerta</span><span>Alerta mostrada: semana 9</span></div></section>
  </>;
}

function RetrospectiveChart({ rows }: { rows: WeeklyRecord[] }) {
  if (!rows.length) return <p>Cargando serie semanal historica...</p>;
  const width = 720, height = 300, left = 48, right = 18, top = 18, bottom = 42;
  const max = Math.max(1, ...rows.flatMap((row) => [row.casos, row.umbral ?? 0]));
  const x = (i: number) => left + i * (width - left - right) / Math.max(rows.length - 1, 1);
  const y = (value: number) => height - bottom - value * (height - top - bottom) / max;
  const cases = rows.map((row, i) => `${x(i)},${y(row.casos)}`).join(" ");
  const threshold = rows.map((row, i) => `${x(i)},${y(row.umbral ?? row.mediana ?? 0)}`).join(" ");
  const markedWeek = rows.findIndex((row) => row.semana_epi === 9);
  return <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Casos semanales, umbral y alertas en La Libertad durante 2023">
    {[0, .25, .5, .75, 1].map((fraction) => { const value = Math.round(max * fraction); const yy = y(value); return <g key={fraction}><line x1={left} x2={width-right} y1={yy} y2={yy} stroke="#e5eaf0"/><text x={left-8} y={yy+4} textAnchor="end">{value}</text></g>; })}
    <polyline points={threshold} fill="none" stroke="#e69a38" strokeDasharray="6 4" strokeWidth="2"/><polyline points={cases} fill="none" stroke="#248a75" strokeWidth="2.5"/>
    {rows.map((row,i)=>row.alerta?<circle key={`alert-${row.semana_epi}`} cx={x(i)} cy={y(row.casos)} r="4.5" fill="#df4549"><title>Semana {row.semana_epi}: {row.casos} casos, alerta</title></circle>:null)}
    {markedWeek>=0&&<><text x={x(markedWeek)} y={y(rows[markedWeek].casos)-12} textAnchor="middle" fontSize="19" fill="#7955bd">★</text><text x={x(markedWeek)+8} y={y(rows[markedWeek].casos)-18} fontSize="11">Alerta SE 9</text></>}
    <text x={left} y={height-12}>1</text><text x={width-right} y={height-12} textAnchor="end">52</text><text x={width/2} y={height-1} textAnchor="middle">Semana epidemiologica</text>
  </svg>;
}

function SeriesChart({ rows }: { rows: WeeklyRecord[] }) {
  if (!rows.length) return <p>No hay filas para los filtros elegidos.</p>;
  const width = 680, height = 250, pad = 32; const max = Math.max(1, ...rows.map((r) => Math.max(r.casos, r.umbral ?? 0)));
  const point = (value: number, i: number) => `${pad + i * (width - 2 * pad) / Math.max(1, rows.length - 1)},${height - pad - value * (height - 2 * pad) / max}`;
  const cases = rows.map((r, i) => point(r.casos, i)).join(" "); const threshold = rows.map((r, i) => point(r.umbral ?? r.mediana ?? 0, i)).join(" ");
  return <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Casos semanales, umbral y alertas"><polyline points={threshold} fill="none" stroke="#e69a38" strokeDasharray="5 4" strokeWidth="2"/><polyline points={cases} fill="none" stroke="#1475aa" strokeWidth="2"/>{rows.map((r, i) => r.alerta ? <circle key={`${r.anio}-${r.semana_epi}`} cx={point(r.casos, i).split(",")[0]} cy={point(r.casos, i).split(",")[1]} r="3" fill="#d7484d"><title>{r.anio} · semana {r.semana_epi}: {r.casos} casos, alerta</title></circle> : null)}<text x="32" y="245">{rows[0].anio} · sem. {rows[0].semana_epi}</text><text x="520" y="245">{rows.at(-1)?.anio} · sem. {rows.at(-1)?.semana_epi}</text></svg>;
}
export function TrendsView({ go }: { go: (s: "home" | "trends") => void }) {
  const [department, setDepartment] = useState("PIURA"); const [from, setFrom] = useState(2010); const [to, setTo] = useState(2023);
  const result = useLoad<WeeklyRecord[]>(() => rupaApi.series(department, from, to), [department, from, to]);
  const rows = useMemo(() => result.data ?? [], [result.data]);
  return <div className="phone-page"><header className="mobile-header"><button className="icon-btn" onClick={() => go("home")}>‹</button><h1>Tendencias semanales</h1></header><div className="screen-content rupa-view"><HistoricalNotice/><div className="rupa-controls"><label>Departamento<select value={department} onChange={(e) => setDepartment(e.target.value)}>{departments.map((d) => <option key={d}>{d}</option>)}</select></label><label>Desde<select value={from} onChange={(e) => setFrom(Number(e.target.value))}>{Array.from({length:14}, (_,i) => 2010+i).map(y => <option key={y}>{y}</option>)}</select></label><label>Hasta<select value={to} onChange={(e) => setTo(Number(e.target.value))}>{Array.from({length:14}, (_,i) => 2010+i).map(y => <option key={y}>{y}</option>)}</select></label></div>{result.error && <p role="alert">{result.error}</p>}
    <section className="rupa-card"><h2>{rows.length.toLocaleString("es-PE")} semanas consultadas</h2><div className="rupa-chart"><SeriesChart rows={rows}/></div><div className="rupa-legend"><span>Casos semanales</span><span>Umbral (si está disponible)</span><span>Punto rojo: alerta</span></div><p>La línea de casos procede de la serie semanal; la línea discontinua muestra el umbral incluido en el CSV.</p></section>
    <section className="rupa-card"><h3>Condiciones históricas en la serie</h3><p>Última observación del periodo: temperatura {rows.at(-1)?.temperatura ?? "s/d"} °C; normal {rows.at(-1)?.temp_normal ?? "s/d"} °C; humedad {rows.at(-1)?.humedad ?? "s/d"}%. No se muestran pronósticos.</p></section>
  </div></div>;
}
