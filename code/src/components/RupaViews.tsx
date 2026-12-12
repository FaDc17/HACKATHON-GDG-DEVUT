import { useEffect, useMemo, useState } from "react";
import InteractiveMap from "./InteractiveMap";
import { EarlyWarningDashboard } from "./EarlyWarningDashboard";
import { rupaApi, type Alert, type Episode, type WeeklyRecord } from "../services/rupaApi";
import "./RupaViews.css";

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
  const weekly = useLoad<WeeklyRecord[]>(() => rupaApi.series("", 2023, 2023).then((rows) => rows.filter((r) => r.semana_epi === 9)), []);
  const episodes = useLoad<Episode[]>(rupaApi.episodes, []);
  const [department, setDepartment] = useState("PIURA");
  const selected = alerts.data?.find((a) => a.departamento === department);
  return <div className="phone-page"><header className="mobile-header"><button className="icon-btn" onClick={() => go("home")}>‹</button><h1>Mapa de riesgo</h1></header><div className="screen-content rupa-view"><HistoricalNotice/>
    {weekly.error && <p role="alert">{weekly.error}</p>}{alerts.error && <p role="alert">{alerts.error}</p>}
    <InteractiveMap riskRecords={weekly.data ?? []}/>
    <label className="rupa-filter">Departamento<select value={department} onChange={(e) => setDepartment(e.target.value)}>{departments.map((d) => <option key={d}>{d}</option>)}</select></label>
    {selected ? <article className="rupa-card"><span>{selected.departamento} · {selected.anio}, semana {selected.semana}</span><h2>{selected.severidad} · {selected.casos_semana} casos</h2><p>Mediana histórica: {selected.mediana_historica} · {selected.veces_la_mediana}× la mediana · Confianza: {selected.confianza || "s/d"}</p><p>{selected.explicacion}</p><p><b>Recomendación de Gemma 4 (generada previamente):</b> {selected.recomendacion}</p><small>{selected.aviso}</small></article> : alerts.data && <p>Sin alerta para {department} en el corte. Los registros de la serie están disponibles en tendencias.</p>}
    {alerts.data && <div className="rupa-alert-list"><h3>Alertas históricas del corte</h3>{alerts.data.map((a) => <button key={a.departamento} onClick={() => setDepartment(a.departamento)}><b>{a.departamento}</b><span>{a.casos_semana} casos · {a.severidad}</span></button>)}</div>}
    <section className="rupa-card"><h3>Generar alertas desde la serie de Kaggle</h3><p>Las reglas estadísticas calculan las alertas. Gemma redacta la explicación y recomendación cuando el servicio Gemma 4 está conectado.</p><EarlyWarningDashboard/></section>
    <section className="rupa-card"><h3>Historial retrospectivo</h3><p>{episodes.data?.length ?? "—"} episodios; {episodes.data?.filter((e) => e.aviso).length ?? "—"} con alerta emitida.</p><div className="rupa-table-wrap"><table><thead><tr><th>Departamento</th><th>Año</th><th>Semana inicio</th><th>Casos</th><th>Alerta</th><th>Anticipación</th></tr></thead><tbody>{episodes.data?.map((e, i) => <tr key={`${e.departamento}-${e.anio}-${e.semana_inicio}-${i}`}><td>{e.departamento}</td><td>{e.anio}</td><td>{e.semana_inicio}</td><td>{e.casos_esa_semana}</td><td>{e.aviso ? "Sí" : "No"}</td><td>{e.semanas_de_anticipacion ?? "—"}</td></tr>)}</tbody></table></div></section>
  </div></div>;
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
