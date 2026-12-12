import { useState } from "react";
import { PERU_DEPARTMENTS } from "../data/peruDepartments";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MONTH_SHARES = [10.1, 11, 14.9, 15.9, 10.5, 7.6, 3.7, 3.4, 3.8, 4.2, 8.3, 6.6];
const SCENARIOS = [
  { label: "Bajo", total: 40_000, monthly: [4026, 4400, 5980, 6344, 4183, 3041, 1497, 1368, 1534, 1681, 3322, 2625] },
  { label: "Medio", total: 180_000, monthly: [18115, 19801, 26909, 28548, 18824, 13686, 6735, 6157, 6904, 7564, 14947, 11812] },
  { label: "Alto", total: 350_000, monthly: [35223, 38502, 52324, 55509, 36602, 26611, 13095, 11972, 13424, 14707, 29063, 22967] },
];
const GROUPS = ["Todos", "Brote activo", "Inmunidad reciente", "Endémico estable", "Baja transmisión o irregular"];
type SourceDepartment = readonly [string, number, number, number, number, number, number, string];
const DEPARTMENTS: readonly SourceDepartment[] = [
  ["LA LIBERTAD", 262, 162, 26502, 49931, 208, 28181, "Brote activo"],
  ["LAMBAYEQUE", 843, 2386, 31460, 9305, 678, 23171, "Brote activo"],
  ["PIURA", 4072, 12150, 79304, 32246, 1117, 22742, "Brote activo"],
  ["LIMA", 1190, 938, 30735, 87864, 1660, 14247, "Brote activo"],
  ["ÁNCASH", 28, 2145, 11658, 18789, 19, 5311, "Brote activo"],
  ["UCAYALI", 3140, 4842, 8174, 740, 1029, 5262, "Brote activo"],
  ["MADRE DE DIOS", 1333, 3641, 1853, 505, 322, 3817, "Brote activo"],
  ["TUMBES", 1455, 723, 12890, 5267, 1061, 3427, "Brote activo"],
  ["CAJAMARCA", 4015, 3639, 7451, 2850, 6305, 1197, "Inmunidad reciente"],
  ["ICA", 4208, 5084, 16889, 30407, 512, 1093, "Inmunidad reciente"],
  ["CALLAO", 9, 8, 2356, 5756, 86, 734, "Inmunidad reciente"],
  ["SAN MARTÍN", 4532, 4270, 6890, 10870, 11867, 11383, "Endémico estable"],
  ["LORETO", 5115, 8926, 6582, 7996, 6112, 5462, "Endémico estable"],
  ["AMAZONAS", 2369, 3575, 3271, 1517, 1983, 3544, "Endémico estable"],
  ["JUNÍN", 5090, 4157, 3580, 3331, 1687, 2605, "Endémico estable"],
  ["HUÁNUCO", 2811, 1580, 2298, 775, 518, 2030, "Endémico estable"],
  ["CUSCO", 1982, 3687, 2630, 2104, 547, 892, "Endémico estable"],
  ["PASCO", 616, 496, 1156, 683, 101, 1449, "Baja transmisión o irregular"],
  ["AYACUCHO", 1663, 782, 695, 362, 39, 84, "Baja transmisión o irregular"],
  ["PUNO", 51, 25, 267, 201, 0, 28, "Baja transmisión o irregular"],
  ["APURÍMAC", 0, 0, 0, 11, 2, 11, "Baja transmisión o irregular"],
  ["AREQUIPA", 7, 0, 0, 21, 0, 8, "Baja transmisión o irregular"],
  ["MOQUEGUA", 0, 0, 0, 0, 0, 1, "Baja transmisión o irregular"],
  ["HUANCAVELICA", 0, 0, 0, 0, 0, 0, "Baja transmisión o irregular"],
  ["TACNA", 0, 0, 0, 0, 0, 0, "Baja transmisión o irregular"],
] ;
type Department = { name: string; values: number[]; group: string };
const DEPARTMENT_ROWS: Department[] = DEPARTMENTS.map(([name, ...rest]) => ({ name, values: rest.slice(0, 6) as number[], group: rest[6] as string }));

const normalizeName = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
const riskColor = (group: string) => group === "Brote activo" ? "#dc4d50" : group === "Inmunidad reciente" ? "#d99a22" : group === "Endémico estable" ? "#388b73" : "#8795a5";

export function Dengue2027Forecast() {
  const [scenarioIndex, setScenarioIndex] = useState(1);
  const [selectedMonth, setSelectedMonth] = useState(3);
  const [selectedGroup, setSelectedGroup] = useState("Todos");
  const [selectedDepartment, setSelectedDepartment] = useState("LA LIBERTAD");
  const scenario = SCENARIOS[scenarioIndex];
  const forecast = scenario.monthly;
  const visibleDepartments = DEPARTMENT_ROWS.filter((item) => selectedGroup === "Todos" || item.group === selectedGroup);
  const department = DEPARTMENT_ROWS.find((item) => item.name === selectedDepartment) ?? DEPARTMENT_ROWS[0];
  const countForMonth = forecast[selectedMonth];
  const peakMonth = forecast.indexOf(Math.max(...forecast));

  return <section className="forecast-2027-panel">
    <header className="forecast-2027-heading"><div><span>PROYECCIÓN FUTURA POR MES · PERÚ</span><h2>Predicción mensual del dengue para 2027</h2><p>Compara cómo se distribuirían los casos mes a mes bajo tres escenarios de total anual.</p><div className="forecast-last-cut"><span>Registrados hasta semana 47 de 2026</span><strong>136,679 casos</strong></div></div><b>2027</b></header>
    <div className="forecast-scenario-picker" role="group" aria-label="Selecciona un escenario de planificación">{SCENARIOS.map((item, index) => <button key={item.label} className={scenarioIndex === index ? "selected" : ""} onClick={() => setScenarioIndex(index)}><span>Escenario {item.label.toLowerCase()}</span><strong>{item.total.toLocaleString("es-PE")}</strong><small>casos asumidos</small></button>)}</div>
    <div className="forecast-2027-chart-card"><div className="forecast-card-heading"><div><h3>Distribución mensual del escenario {scenario.label.toLowerCase()}</h3><p>Selecciona un mes para ver el valor estimado.</p></div><div className="forecast-month-detail"><span>{MONTHS[selectedMonth]}</span><strong>{countForMonth.toLocaleString("es-PE")}</strong><small>{MONTH_SHARES[selectedMonth].toFixed(1)}% del total</small></div></div><MonthlyScenarioChart values={forecast} selectedMonth={selectedMonth} onSelectMonth={setSelectedMonth}/><div className="forecast-month-labels">{MONTHS.map((month, index) => <button className={index === selectedMonth ? "selected" : ""} key={month} onClick={() => setSelectedMonth(index)}>{month}</button>)}</div></div>

    <section className="forecast-gemma-interpretation"><div className="forecast-gemma-mark">✦</div><div className="forecast-gemma-copy"><div className="forecast-gemma-kicker">INTERPRETACIÓN · GEMMA 4</div><h3>Lectura del escenario {scenario.label.toLowerCase()}</h3><p>En el escenario seleccionado, el reparto histórico sitúa el mayor volumen en {MONTHS[peakMonth]}, con {forecast[peakMonth].toLocaleString("es-PE")} casos estimados ({MONTH_SHARES[peakMonth].toFixed(1)}% del supuesto anual). Para {MONTHS[selectedMonth]}, la curva muestra {countForMonth.toLocaleString("es-PE")} casos ({MONTH_SHARES[selectedMonth].toFixed(1)}%).</p><p>Esto orienta la preparación por temporada; el total anual elegido es un supuesto de planificación, no un resultado calculado por el modelo.</p><small>Lectura dinámica basada en los resultados del notebook. Gemma 4 no se ejecuta en tiempo real en esta versión.</small></div></section>

    <div className="forecast-error-chips"><div><span>Error medio de la forma mensual</span><strong>47%</strong></div><div><span>Error mediano del total anual</span><strong>62%</strong></div><div><span>Error mediano de un mes</span><strong>64%</strong></div></div>
    <p className="forecast-method-note">Fuente: CSV de vigilancia 2000–2025 (1,065,274 casos) y Excel departamental 2021–2026. La curva aplica la mediana del reparto mensual de 2010–2025 al total elegido. En la prueba retrospectiva de 2012–2025, el error medio de la forma mensual fue 47%. Los tres totales son escenarios, no una predicción del total de casos.</p>

    <section className="forecast-risk-section"><div className="forecast-card-heading"><div><h3>Mapa de riesgo por departamento</h3><p>Clasificación del notebook según los datos 2021–2026 (2026 hasta semana 47).</p></div><label>Filtrar grupo<select value={selectedGroup} onChange={(event) => { const nextGroup = event.target.value; setSelectedGroup(nextGroup); const firstVisible = DEPARTMENT_ROWS.find((item) => nextGroup === "Todos" || item.group === nextGroup); if (firstVisible) setSelectedDepartment(firstVisible.name); }}>{GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}</select></label></div><div className="forecast-risk-layout"><svg className="forecast-risk-map" viewBox="0 0 260 430" role="img" aria-label="Mapa interactivo de grupos de riesgo de dengue por departamento en Perú">{PERU_DEPARTMENTS.features.map((feature, index) => {
      const name = String(feature.properties?.shapeName ?? "");
      const item = DEPARTMENT_ROWS.find((row) => normalizeName(row.name) === normalizeName(name));
      if (!item || (selectedGroup !== "Todos" && item.group !== selectedGroup)) return null;
      const selected = item.name === selectedDepartment;
      return <path key={`${name}-${index}`} d={geometryToSvgPath(feature.geometry)} fill={riskColor(item.group)} stroke={selected ? "#17324a" : "#fff"} strokeWidth={selected ? 2 : 1} opacity={selectedGroup === "Todos" || item.group === selectedGroup ? 0.9 : 0.15} tabIndex={0} role="button" aria-label={`${name}, ${item.group}`} onClick={() => setSelectedDepartment(item.name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedDepartment(item.name); }}><title>{name}: {item.group} · {item.values[5].toLocaleString("es-PE")} casos registrados al corte de semana 47 de 2026</title></path>;
    })}</svg><div className="forecast-risk-detail"><strong>{department.name}</strong><span className="forecast-risk-badge" style={{ backgroundColor: riskColor(department.group) }}>{department.group}</span><p>Casos acumulados al corte de semana 47 de 2026</p><b>{department.values[5].toLocaleString("es-PE")}</b><div className="forecast-department-years">{[2021, 2022, 2023, 2024, 2025, 2026].map((yearValue, index) => <div key={yearValue}><span>{yearValue}{yearValue === 2026 ? "*" : ""}</span><strong>{department.values[index].toLocaleString("es-PE")}</strong></div>)}</div><small>* 2026 es un corte parcial hasta la semana 47.</small></div></div><div className="forecast-risk-legend">{GROUPS.slice(1).map((group) => <span key={group}><i style={{ background: riskColor(group) }}/>{group}</span>)}</div><div className="forecast-department-list">{visibleDepartments.map((item) => <button key={item.name} className={item.name === selectedDepartment ? "selected" : ""} onClick={() => setSelectedDepartment(item.name)}><i style={{ background: riskColor(item.group) }}/><span>{item.name}</span><strong>{item.values[5].toLocaleString("es-PE")}</strong></button>)}</div></section>

    <section className="forecast-specification"><header><div><span>FICHA TÉCNICA</span><h3>Especificación del análisis</h3></div><small>Base del notebook de análisis</small></header><dl><div><dt>Objetivo</dt><dd>Distribuir por mes un total anual elegido como escenario de planificación.</dd></div><div><dt>Datos de entrada</dt><dd>Vigilancia epidemiológica 2000–2025 y totales departamentales 2021–2026 (corte 2026: semana 47).</dd></div><div><dt>Método mensual</dt><dd>Mediana de la proporción de casos por mes en 2010–2025; la curva se escala según el escenario bajo, medio o alto.</dd></div><div><dt>Validación retrospectiva</dt><dd>Error medio de la forma mensual: 47%. Error mediano del total anual: 62%. Error mediano de un mes: 64%.</dd></div><div><dt>Alcance y límites</dt><dd>Los totales 40,000, 180,000 y 350,000 son supuestos, no predicciones del total. No incorpora clima; el brote de 2026 podría modificar la estacionalidad.</dd></div></dl></section>
  </section>;
}

function geometryToSvgPath(geometry: (typeof PERU_DEPARTMENTS.features)[number]["geometry"]) {
  const coords = geometry?.type === "Polygon" || geometry?.type === "MultiPolygon" ? geometry.coordinates : [];
  const rings = collectRings(coords);
  const minLon = -81.6, maxLon = -68.5, minLat = -18.6, maxLat = 0.2;
  return rings.map((ring) => ring.map(([lon, lat], index) => {
    const x = 8 + (lon - minLon) / (maxLon - minLon) * 244;
    const y = 8 + (maxLat - lat) / (maxLat - minLat) * 414;
    return `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join("") + "Z").join("");
}

function collectRings(value: unknown): number[][][] {
  if (!Array.isArray(value)) return [];
  if (value.length && Array.isArray(value[0]) && typeof value[0][0] === "number") return [value as number[][]];
  return value.flatMap(collectRings);
}

function MonthlyScenarioChart({ values, selectedMonth, onSelectMonth }: { values: number[]; selectedMonth: number; onSelectMonth: (month: number) => void }) {
  const width = 720, height = 220, left = 42, right = 12, top = 10, bottom = 22;
  const max = Math.max(...values) * 1.12;
  const barStep = (width - left - right) / values.length;
  const plotHeight = height - top - bottom;
  return <svg className="forecast-month-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Casos estimados por mes en el escenario elegido">{values.map((value, index) => {
    const barHeight = value / max * plotHeight;
    const x = left + index * barStep + barStep * 0.17;
    const y = height - bottom - barHeight;
    return <g key={MONTHS[index]} role="button" tabIndex={0} aria-label={`${MONTHS[index]}: ${value.toLocaleString("es-PE")} casos estimados`} onClick={() => onSelectMonth(index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelectMonth(index); }}><rect x={x} y={y} width={barStep * 0.66} height={barHeight} rx="5" fill={index === selectedMonth ? "#7352bd" : "#93afd7"}/><text x={x + barStep * 0.33} y={y - 5} textAnchor="middle">{value.toLocaleString("es-PE")}</text></g>;
  })}</svg>;
}
