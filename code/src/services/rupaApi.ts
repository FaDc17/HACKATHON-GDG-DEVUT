export type Alert = { departamento: string; anio: number; semana: number; casos_semana: number; mediana_historica: number; veces_la_mediana: number; severidad: string; confianza: string | null; brote_ya_en_curso: boolean; titulo: string; explicacion: string; recomendacion: string; aviso: string; humedad_pct: number | null; temperatura_vs_normal_c: number | null };
export type WeeklyRecord = { departamento: string; anio: number; semana_epi: number; casos: number; mediana: number | null; veces_la_mediana: number | null; umbral: number | null; alerta: boolean; temperatura: number | null; temp_normal: number | null; humedad: number | null; confianza: string | null; brote_ya_en_curso: boolean };
export type Episode = { departamento: string; anio: number; semana_inicio: number; casos_esa_semana: number; aviso: boolean; semanas_de_anticipacion: number | null };

async function csv(path: string): Promise<Record<string, string>[]> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`No se pudo cargar ${path}`);
  const text = (await response.text()).replace(/^\uFEFF/, "");
  const rows: string[][] = []; let row: string[] = []; let field = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += char;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const headers = rows.shift() ?? [];
  return rows.filter((r) => r.some((v) => v !== "")).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
}
const num = (value: string | undefined) => value === undefined || value === "" ? null : Number(value);
const bool = (value: string | undefined) => /^(true|1|si|sí)$/i.test(value ?? "");
export const rupaApi = {
  async alerts(): Promise<Alert[]> {
    const rows = await csv("/alerta-final.csv");
    return rows.map((r) => ({ departamento:r.departamento, anio:Number(r.anio), semana:Number(r.semana), casos_semana:Number(r.casos_semana), mediana_historica:Number(r.mediana_historica), veces_la_mediana:Number(r.veces_la_mediana), severidad:r.severidad, confianza:r.confianza || null, brote_ya_en_curso:bool(r.brote_ya_en_curso), titulo:r.titulo, explicacion:r.explicacion, recomendacion:r.recomendacion, aviso:r.aviso, humedad_pct:num(r.humedad_pct), temperatura_vs_normal_c:num(r.temperatura_vs_normal_C) }));
  },
  async series(department = "", fromYear = 2010, toYear = 2023): Promise<WeeklyRecord[]> {
    const rows = await csv("/dengue-series.csv");
    return rows.filter((r) => (!department || r.departamento === department) && Number(r.anio) >= fromYear && Number(r.anio) <= toYear).map((r) => ({ departamento:r.departamento, anio:Number(r.anio), semana_epi:Number(r.semana_epi), casos:Number(r.casos), mediana:num(r.mediana), veces_la_mediana:num(r.veces_la_mediana), umbral:num(r.umbral), alerta:bool(r.alerta), temperatura:num(r.temperatura), temp_normal:num(r.temp_normal), humedad:num(r.humedad), confianza:r.confianza || null, brote_ya_en_curso:bool(r.brote_ya_en_curso) }));
  },
  async episodes(): Promise<Episode[]> {
    const rows = await csv("/episodios-2010-2023.csv");
    return rows.map((r) => ({ departamento:r.departamento, anio:Number(r.anio), semana_inicio:Number(r.semana_inicio), casos_esa_semana:Number(r.casos_esa_semana), aviso:bool(r["avisó"]), semanas_de_anticipacion:num(r.semanas_de_anticipacion) }));
  },
};
