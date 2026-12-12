import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureSchema, pool } from "./db.mjs";

const defaultCsv = "C:\\Users\\Fabian Dc\\Downloads\\daniel\\episodios_2010_2023.csv";
const csvPath = process.argv[2] || defaultCsv;

function parseCsv(text) {
  return text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((line, index) => {
      const values = line.split(",").map((value) => value.trim());
      if (values.length !== 6) {
        throw new Error(`La fila ${index + 2} no tiene 6 columnas.`);
      }

      const [departamento, anio, semana, casos, aviso, anticipacion] = values;
      const record = {
        departamento: departamento.toUpperCase(),
        anio: Number(anio),
        semana_inicio: Number(semana),
        casos_esa_semana: Number(casos),
        aviso: aviso.toLowerCase() === "true",
        semanas_de_anticipacion: anticipacion ? Number(anticipacion) : null,
      };

      if (
        !record.departamento ||
        !Number.isInteger(record.anio) ||
        !Number.isInteger(record.semana_inicio) ||
        !Number.isInteger(record.casos_esa_semana) ||
        !Number.isFinite(record.semanas_de_anticipacion ?? 0)
      ) {
        throw new Error(`La fila ${index + 2} contiene datos inválidos.`);
      }
      return record;
    });
}

await ensureSchema();
const records = parseCsv(await fs.readFile(csvPath, "utf8"));
const client = await pool.connect();

try {
  await client.query("BEGIN");
  for (const record of records) {
    await client.query(
      `INSERT INTO episodios_epidemiologicos
        (departamento, anio, semana_inicio, casos_esa_semana, aviso, semanas_de_anticipacion)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (departamento, anio, semana_inicio)
       DO UPDATE SET
         casos_esa_semana = EXCLUDED.casos_esa_semana,
         aviso = EXCLUDED.aviso,
         semanas_de_anticipacion = EXCLUDED.semanas_de_anticipacion`,
      [
        record.departamento,
        record.anio,
        record.semana_inicio,
        record.casos_esa_semana,
        record.aviso,
        record.semanas_de_anticipacion,
      ],
    );
  }
  await client.query("COMMIT");
  console.log(`Importados ${records.length} episodios en Neon.`);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
