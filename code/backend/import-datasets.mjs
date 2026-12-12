import "dotenv/config";
import fs from "node:fs/promises";
import { Readable } from "node:stream";
import XLSX from "xlsx";
import { from as copyFrom } from "pg-copy-streams";
import { ensureSchema, pool } from "./db.mjs";

const carpeta = "C:\\Users\\Fabian Dc\\Downloads\\archivos csv";
const archivoDengue = `${carpeta}\\datos_abiertos_vigilancia_dengue_2000_2025_0.csv`;
const archivoProyecciones = `${carpeta}\\proy_07_4.xlsx`;

function parseCsvLine(line) {
  const values = [];
  let value = "";
  let quoted = false;
  for (const character of line) {
    if (character === '"') quoted = !quoted;
    else if (character === "," && !quoted) {
      values.push(value.trim());
      value = "";
    } else value += character;
  }
  values.push(value.trim());
  return values.map((item) => item.replace(/^"|"$/g, ""));
}

async function importDengue() {
  const lines = (await fs.readFile(archivoDengue, "utf8"))
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(1);
  const records = [];
  for (const line of lines) {
      const values = parseCsvLine(line);
      if (values.length < 15) continue;
      records.push([
        values[0], values[1], values[2], values[3], values[4], Number(values[5]),
        Number(values[6]), values[7], values[8], values[9], values[10],
        values[12] ? Number(values[12]) : null, values[13], values[14],
      ]);
  }

  const client = await pool.connect();
  const escapeCopyValue = (value) =>
    value === null || value === undefined
      ? "\\N"
      : String(value).replaceAll("\\", "\\\\").replaceAll("\t", "\\t").replaceAll("\n", "\\n");
  try {
    await client.query("TRUNCATE TABLE casos_dengue RESTART IDENTITY");
    const copyStream = client.query(
      copyFrom(`COPY casos_dengue
        (departamento, provincia, distrito, localidad, enfermedad, anio, semana,
         diagnostico, tipo_diagnostico, diresa, ubigeo, edad, tipo_edad, sexo)
        FROM STDIN WITH (FORMAT text, DELIMITER E'\\t', NULL '\\N')`),
    );
    await new Promise((resolve, reject) => {
      copyStream.once("finish", resolve);
      copyStream.once("error", reject);
      Readable.from(records.map((record) => `${record.map(escapeCopyValue).join("\t")}\n`)).pipe(copyStream);
    });
  } finally {
    client.release();
  }
  console.log(`Importados ${records.length} registros de dengue.`);
}

async function importProjectionBatch(rows) {
  const values = [];
  const placeholders = rows.map((row, index) => {
    values.push(row.indicador, row.departamento, row.valor);
    return `($${index * 3 + 1}, $${index * 3 + 2}, $${index * 3 + 3})`;
  });
  if (!values.length) return;
  await pool.query(
    `INSERT INTO indicadores_demograficos (indicador, departamento, valor)
     VALUES ${placeholders.join(",")}
     ON CONFLICT (indicador, departamento, periodo)
     DO UPDATE SET valor = EXCLUDED.valor`,
    values,
  );
}

async function importProjections() {
  const workbook = XLSX.readFile(archivoProyecciones);
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
    header: 1,
    defval: null,
  });
  const records = [];
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index]?.[0] !== "Indicadores demográficos") continue;
    const departments = (rows[index + 1] || []).slice(1).filter(Boolean);
    for (let rowIndex = index + 2; rowIndex < rows.length; rowIndex += 1) {
      const label = rows[rowIndex]?.[0];
      if (!label) continue;
      if (rows[rowIndex][0] === "Indicadores demográficos") break;
      const values = rows[rowIndex].slice(1, departments.length + 1);
      for (let departmentIndex = 0; departmentIndex < departments.length; departmentIndex += 1) {
        const value = values[departmentIndex];
        if (typeof value === "number") {
          records.push({ indicador: String(label).trim(), departamento: departments[departmentIndex], valor: value });
        }
      }
    }
  }
  for (let start = 0; start < records.length; start += 300) {
    await importProjectionBatch(records.slice(start, start + 300));
  }
  console.log(`Importados ${records.length} indicadores demográficos.`);
}

await ensureSchema();
await importDengue();
await importProjections();
await pool.end();
