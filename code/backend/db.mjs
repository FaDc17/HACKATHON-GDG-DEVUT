import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("Falta DATABASE_URL en backend/.env");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  ssl: { rejectUnauthorized: false },
});

export async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS episodios_epidemiologicos (
      id BIGSERIAL PRIMARY KEY,
      departamento TEXT NOT NULL,
      anio INTEGER NOT NULL CHECK (anio BETWEEN 1900 AND 2200),
      semana_inicio INTEGER NOT NULL CHECK (semana_inicio BETWEEN 1 AND 53),
      casos_esa_semana INTEGER NOT NULL CHECK (casos_esa_semana >= 0),
      aviso BOOLEAN NOT NULL,
      semanas_de_anticipacion NUMERIC(5, 1),
      archivo_origen TEXT NOT NULL DEFAULT 'episodios_2010_2023.csv',
      creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (departamento, anio, semana_inicio)
    );

    CREATE INDEX IF NOT EXISTS epidemic_episodes_department_idx
      ON episodios_epidemiologicos (departamento);
    CREATE INDEX IF NOT EXISTS epidemic_episodes_year_idx
      ON episodios_epidemiologicos (anio);

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'episodios_epidemiologicos' AND column_name = 'source_file'
      ) THEN
        ALTER TABLE episodios_epidemiologicos RENAME COLUMN source_file TO archivo_origen;
      END IF;
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'episodios_epidemiologicos' AND column_name = 'created_at'
      ) THEN
        ALTER TABLE episodios_epidemiologicos RENAME COLUMN created_at TO creado_en;
      END IF;
    END $$;

    CREATE TABLE IF NOT EXISTS reportes (
      id UUID PRIMARY KEY,
      usuario_id TEXT,
      latitud NUMERIC(9, 6),
      longitud NUMERIC(9, 6),
      departamento TEXT,
      provincia TEXT,
      distrito TEXT,
      fecha_inicio_sintomas DATE,
      sintomas JSONB NOT NULL DEFAULT '[]'::jsonb,
      comentarios TEXT,
      foto_url TEXT,
      creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      recibido_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS reportes_ubicacion_idx
      ON reportes (departamento, provincia, distrito);

    CREATE TABLE IF NOT EXISTS usuarios (
      id UUID PRIMARY KEY,
      nombre TEXT NOT NULL,
      dni TEXT NOT NULL UNIQUE,
      correo TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      rol TEXT NOT NULL DEFAULT 'ciudadano'
        CHECK (rol IN ('ciudadano', 'administrador')),
      creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS temperaturas (
      id BIGSERIAL PRIMARY KEY,
      departamento TEXT NOT NULL,
      provincia TEXT,
      latitud NUMERIC(9, 6),
      longitud NUMERIC(9, 6),
      fecha DATE NOT NULL,
      temperatura NUMERIC(6, 2) NOT NULL,
      periodo TEXT,
      unidad TEXT NOT NULL DEFAULT '°C',
      fuente TEXT NOT NULL DEFAULT 'Open-Meteo',
      creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (departamento, provincia, fecha, periodo, fuente)
    );

    CREATE INDEX IF NOT EXISTS temperaturas_departamento_fecha_idx
      ON temperaturas (departamento, fecha);

    CREATE TABLE IF NOT EXISTS casos_dengue (
      id BIGSERIAL PRIMARY KEY,
      departamento TEXT NOT NULL,
      provincia TEXT,
      distrito TEXT,
      localidad TEXT,
      enfermedad TEXT,
      anio INTEGER NOT NULL,
      semana INTEGER NOT NULL,
      diagnostico TEXT,
      tipo_diagnostico TEXT,
      diresa TEXT,
      ubigeo TEXT,
      edad INTEGER,
      tipo_edad TEXT,
      sexo TEXT,
      fuente TEXT NOT NULL DEFAULT 'datos_abiertos_vigilancia_dengue_2000_2025'
    );

    ALTER TABLE casos_dengue
      DROP CONSTRAINT IF EXISTS casos_dengue_departamento_provincia_distrito_localidad_anio_key;

    CREATE INDEX IF NOT EXISTS casos_dengue_departamento_fecha_idx
      ON casos_dengue (departamento, anio, semana);

    CREATE TABLE IF NOT EXISTS indicadores_demograficos (
      id BIGSERIAL PRIMARY KEY,
      indicador TEXT NOT NULL,
      departamento TEXT NOT NULL,
      periodo TEXT NOT NULL DEFAULT '2025-2030',
      valor NUMERIC,
      unidad TEXT,
      fuente TEXT NOT NULL DEFAULT 'proy_07_4.xlsx',
      UNIQUE (indicador, departamento, periodo)
    );
  `);
}
