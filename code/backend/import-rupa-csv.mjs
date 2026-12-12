import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "csv-parse/sync";
import { pool } from "./db.mjs";

const root = resolve(process.cwd(), "../..");
const specs = [
  { file: "alerta_final.csv", table: "rupa_alerts", keys: ["departamento", "anio", "semana"], cols: ["departamento","anio","semana","zona","semana_epidemiologica","casos_semana","mediana_historica","veces_la_mediana","semanas_de_aumento_seguidas_minimo","temperatura_vs_normal_C","humedad_pct","severidad","confianza","brote_ya_en_curso","titulo","explicacion","recomendacion","aviso","numeros_no_respaldados"], nums: new Set(["anio","semana","semana_epidemiologica","casos_semana","mediana_historica","veces_la_mediana","semanas_de_aumento_seguidas_minimo","temperatura_vs_normal_C","humedad_pct"]), bools: new Set(["brote_ya_en_curso"]), required: ["departamento","anio","semana","casos_semana"] },
  { file: "serie_semanal.csv", table: "rupa_weekly_series", keys: ["departamento", "anio", "semana_epi"], cols: ["departamento","anio","semana_epi","casos","mediana","veces_la_mediana","temperatura","temp_normal","humedad","alerta","confianza","brote_ya_en_curso","umbral"], nums: new Set(["anio","semana_epi","casos","mediana","veces_la_mediana","temperatura","temp_normal","humedad","umbral"]), bools: new Set(["alerta","brote_ya_en_curso"]), required: ["departamento","anio","semana_epi","casos"] },
  { file: "episodios_2010_2023.csv", table: "rupa_episodes", keys: ["departamento", "anio", "semana_inicio"], cols: ["departamento","anio","semana_inicio","casos_esa_semana","avisó","semanas_de_anticipacion"], nums: new Set(["anio","semana_inicio","casos_esa_semana","semanas_de_anticipacion"]), bools: new Set(["avisó"]), required: ["departamento","anio","semana_inicio","casos_esa_semana","avisó"] },
];
function cleanText(s) { return s.replace(/^\uFEFF/, "").trim(); }
function value(v, col, spec) {
  const s = cleanText(v ?? ""); if (!s || ["nan","null","none"].includes(s.toLowerCase())) return null;
  if (spec.nums.has(col)) { const n = Number(s); if (!Number.isFinite(n)) throw new Error(`Invalid number ${col}: ${s}`); return n; }
  if (spec.bools.has(col)) { if (/^(true|1|sí|si)$/i.test(s)) return true; if (/^(false|0|no)$/i.test(s)) return false; throw new Error(`Invalid boolean ${col}: ${s}`); }
  return s;
}
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query(await readFile(resolve(process.cwd(), "schema-rupa.sql"), "utf8"));
  for (const spec of specs) {
    const text = (await readFile(resolve(root, spec.file), "utf8")).replace(/^\uFEFF/, "");
    const records = parse(text, { columns: true, skip_empty_lines: true, bom: true, trim: true });
    const headers = Object.keys(records[0] || {});
    const missing = spec.required.filter((c) => !headers.includes(c));
    if (missing.length) throw new Error(`${spec.file} missing columns: ${missing.join(", ")}`);
    const unique = new Set();
    let inserted = 0;
    let updated = 0;
    for (const rec of records) {
      const vals = spec.cols.map((c) => value(rec[c], c, spec));
      const row = Object.fromEntries(spec.cols.map((c, i) => [c, vals[i]]));
      const key = spec.keys.map((k) => row[k]).join("|");
      if (unique.has(key)) throw new Error(`Duplicate key in ${spec.file}: ${key}`);
      unique.add(key);
      const qcols = spec.cols.map((c) => c === "temperatura_vs_normal_C" ? "temperatura_vs_normal_c" : c === "avisó" ? "aviso" : c.toLowerCase());
      const placeholders = vals.map((_, i) => `$${i + 1}`);
      const conflict = spec.keys.map((k) => k === "temperatura_vs_normal_C" ? "temperatura_vs_normal_c" : k).join(", ");
      const updates = qcols.filter((c) => !conflict.split(", ").includes(c)).map((c) => `${c}=EXCLUDED.${c}`).join(", ");
      const result = await client.query(`INSERT INTO ${spec.table} (${qcols.join(",")}) VALUES (${placeholders.join(",")}) ON CONFLICT (${conflict}) DO UPDATE SET ${updates} RETURNING (xmax = 0) AS inserted`, vals);
      if (result.rows[0].inserted) inserted++; else updated++;
    }
    console.log(`${spec.file}: ${records.length} rows processed; ${inserted} inserted, ${updated} updated`);
  }
  await client.query("COMMIT");
} catch (error) { await client.query("ROLLBACK"); console.error(error.message); process.exitCode = 1; }
finally { client.release(); await pool.end(); }
