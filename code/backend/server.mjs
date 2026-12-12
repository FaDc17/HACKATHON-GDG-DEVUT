import "dotenv/config";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import express from "express";
import cors from "cors";
import { ensureSchema, pool } from "./db.mjs";

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:8443" }));
app.use(express.json({ limit: "1mb" }));

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored).split(":");
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expected, "hex");
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
}

app.get("/api/health", async (_request, response) => {
  try {
    await pool.query("SELECT 1");
    response.json({ ok: true, database: "connected" });
  } catch {
    response.status(503).json({ ok: false, database: "unavailable" });
  }
});

app.post("/api/autenticacion/registro", async (request, response) => {
  const { nombre, dni, correo, password } = request.body || {};
  if (!nombre || !dni || !correo || !password || password.length < 8) {
    return response.status(400).json({ error: "Completa los datos y usa una contraseña de 8 caracteres como mínimo." });
  }
  try {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO usuarios (id, nombre, dni, correo, password_hash, rol)
       VALUES ($1, $2, $3, $4, $5, $6)`,
       [id, nombre.trim(), dni.trim(), correo.trim().toLowerCase(), hashPassword(password), "ciudadano"],
    );
    response.status(201).json({ id, nombre: nombre.trim(), dni: dni.trim(), correo: correo.trim().toLowerCase(), rol: "ciudadano" });
  } catch (error) {
    if (error?.code === "23505") {
      return response.status(409).json({ error: "El DNI o correo ya está registrado." });
    }
    response.status(500).json({ error: "No se pudo crear la cuenta." });
  }
});

app.post("/api/autenticacion/login", async (request, response) => {
  const { dni, password } = request.body || {};
  if (!dni || !password) return response.status(400).json({ error: "DNI y contraseña son obligatorios." });
  const result = await pool.query(
    "SELECT id, nombre, dni, correo, rol, password_hash FROM usuarios WHERE dni = $1",
    [String(dni).trim()],
  );
  const user = result.rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return response.status(401).json({ error: "Credenciales inválidas." });
  }
  response.json({
    usuario: { id: user.id, nombre: user.nombre, dni: user.dni, correo: user.correo, rol: user.rol },
  });
});

app.get("/api/epidemiology/episodes", async (request, response) => {
  const { departamento, anio } = request.query;
  const values = [];
  const conditions = [];

  if (departamento) {
    values.push(String(departamento).toUpperCase());
    conditions.push(`departamento = $${values.length}`);
  }
  if (anio) {
    values.push(Number(anio));
    conditions.push(`anio = $${values.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  try {
    const result = await pool.query(
      `SELECT departamento, anio, semana_inicio, casos_esa_semana,
              aviso, semanas_de_anticipacion
       FROM episodios_epidemiologicos
       ${where}
       ORDER BY anio, semana_inicio, departamento`,
      values,
    );
    response.json({ data: result.rows });
  } catch {
    response.status(500).json({ error: "No se pudieron consultar los episodios." });
  }
});

app.get("/api/epidemiology/summary", async (_request, response) => {
  try {
    const result = await pool.query(`
      SELECT departamento,
             SUM(casos_esa_semana)::INTEGER AS casos,
             COUNT(*)::INTEGER AS episodios,
             MAX(anio)::INTEGER AS ultimo_anio
       FROM episodios_epidemiologicos
      GROUP BY departamento
      ORDER BY casos DESC
    `);
    response.json({ data: result.rows });
  } catch {
    response.status(500).json({ error: "No se pudo generar el resumen." });
  }
});

app.get("/api/temperaturas", async (request, response) => {
  const { departamento, desde, hasta } = request.query;
  const values = [];
  const conditions = [];
  if (departamento) {
    values.push(String(departamento).toUpperCase());
    conditions.push(`departamento = $${values.length}`);
  }
  if (desde) {
    values.push(String(desde));
    conditions.push(`fecha >= $${values.length}`);
  }
  if (hasta) {
    values.push(String(hasta));
    conditions.push(`fecha <= $${values.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  try {
    const result = await pool.query(
      `SELECT departamento, provincia, latitud, longitud, fecha,
              temperatura, periodo, unidad, fuente
       FROM temperaturas ${where}
       ORDER BY fecha, departamento`,
      values,
    );
    response.json({ data: result.rows });
  } catch {
    response.status(500).json({ error: "No se pudieron consultar las temperaturas." });
  }
});

app.get("/api/reportes/graficos", async (_request, response) => {
  try {
    const [porDepartamento, porAnio] = await Promise.all([
      pool.query(`
        SELECT departamento, COUNT(*)::INTEGER AS casos
        FROM casos_dengue
        GROUP BY departamento
        ORDER BY casos DESC
      `),
      pool.query(`
        SELECT anio, COUNT(*)::INTEGER AS casos
        FROM casos_dengue
        GROUP BY anio
        ORDER BY anio
      `),
    ]);
    response.json({
      casosPorDepartamento: porDepartamento.rows,
      casosPorAnio: porAnio.rows,
    });
  } catch {
    response.status(500).json({ error: "No se pudieron generar los gráficos." });
  }
});

app.get("/api/informes/demografia", async (request, response) => {
  const departamento = request.query.departamento;
  try {
    const result = await pool.query(
      `SELECT indicador, departamento, periodo, valor, unidad, fuente
       FROM indicadores_demograficos
       ${departamento ? "WHERE departamento = $1" : ""}
       ORDER BY departamento, indicador`,
      departamento ? [String(departamento)] : [],
    );
    response.json({ data: result.rows });
  } catch {
    response.status(500).json({ error: "No se pudo generar el informe demográfico." });
  }
});

app.post("/api/reportes", async (request, response) => {
  const {
    id,
    usuario_id: usuarioId = null,
    latitud = null,
    longitud = null,
    departamento = null,
    provincia = null,
    distrito = null,
    fecha_inicio_sintomas: fechaInicio = null,
    sintomas = [],
    comentarios = null,
    foto_url: fotoUrl = null,
  } = request.body || {};

  if (!id || !Array.isArray(sintomas)) {
    return response.status(400).json({ error: "El reporte requiere id y síntomas válidos." });
  }

  try {
    await pool.query(
      `INSERT INTO reportes
        (id, usuario_id, latitud, longitud, departamento, provincia, distrito,
         fecha_inicio_sintomas, sintomas, comentarios, foto_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
       ON CONFLICT (id) DO NOTHING`,
      [
        id,
        usuarioId,
        latitud,
        longitud,
        departamento,
        provincia,
        distrito,
        fechaInicio,
        JSON.stringify(sintomas),
        comentarios,
        fotoUrl,
      ],
    );
    response.status(201).json({ ok: true, id, estado: "recibido" });
  } catch {
    response.status(500).json({ error: "No se pudo guardar el reporte en la nube." });
  }
});

async function interpretarConGemma(casos, instrucciones) {
  const ollamaUrl = process.env.OLLAMA_URL || "http://127.0.0.1:11434/api/generate";
  const model = process.env.OLLAMA_MODEL || "gemma4:e4b";
  const result = await fetch(ollamaUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      prompt: `${instrucciones}
Datos verificables:
${JSON.stringify(casos)}`,
    }),
  });
  if (!result.ok) throw new Error("Gemma no está disponible.");
  const data = await result.json();
  return { summary: data.response || "Gemma no devolvió una interpretación.", model };
}

app.post("/api/gemma/analizar", async (request, response) => {
  const { casos = [] } = request.body || {};
  if (!Array.isArray(casos)) return response.status(400).json({ error: "casos debe ser un arreglo." });

  try {
    const interpretation = await interpretarConGemma(
      casos,
      `Analiza estos reportes epidemiológicos en español. No diagnostiques,
no inventes datos y entrega una interpretación preventiva breve.`,
    );
    response.json({
      ...interpretation,
      geographicFindings: [],
      generatedAt: new Date().toISOString(),
      kind: "interpretation",
    });
  } catch {
    response.status(503).json({ error: "Gemma no está disponible. Inicia Ollama o configura otro proveedor." });
  }
});

app.get("/api/alertas-tempranas", async (request, response) => {
  const departamento = request.query.departamento;
  const values = departamento ? [String(departamento).toUpperCase()] : [];
  const where = departamento ? "WHERE departamento = $1" : "";
  try {
    const result = await pool.query(
      `SELECT departamento, anio, semana_inicio, casos_esa_semana,
              aviso, semanas_de_anticipacion
       FROM episodios_epidemiologicos
       ${where}
       ORDER BY anio DESC, semana_inicio DESC`,
      values,
    );
    const datos = result.rows;
    const alertas = datos.filter((item) => item.aviso);
    let interpretation = {
      summary:
        "Señal histórica disponible. La interpretación automática de Gemma estará disponible cuando el modelo esté conectado.",
      model: "Gemma pendiente",
    };
    try {
      interpretation = await interpretarConGemma(
        {
          registros: datos,
          totalRegistros: datos.length,
          totalAvisos: alertas.length,
          departamentos: [...new Set(datos.map((item) => item.departamento))],
        },
        `Interpreta señales de alarma temprana de dengue basadas únicamente en los registros
proporcionados. El campo "aviso" es una etiqueta histórica del dataset y no debes cambiarla.
Devuelve: resumen, evidencia (años, semanas y departamentos), limitaciones del dataset
y acciones preventivas no clínicas. No diagnostiques, no inventes predicciones y aclara
que Gemma interpreta la señal, pero no reemplaza un modelo epidemiológico validado.`,
      );
    } catch {
      // La señal de Kaggle debe seguir visible aunque Ollama/Gemma esté desconectado.
    }
    response.json({
      señal: {
        existe: alertas.length > 0,
        avisos: alertas.length,
        registros: datos.length,
        semanasAnticipacion: alertas
          .map((item) => Number(item.semanas_de_anticipacion))
          .filter(Number.isFinite),
      },
      ...interpretation,
      generadoEn: new Date().toISOString(),
    });
  } catch (error) {
    response.status(503).json({
      error: "No se pudo generar la interpretación. Comprueba la base de datos y Gemma.",
    });
  }
});

await ensureSchema();
app.listen(port, () => {
  console.log(`Rupa Unquy API escuchando en http://localhost:${port}`);
});
