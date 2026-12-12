import { Capacitor } from "@capacitor/core";
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from "@capacitor-community/sqlite";

export type ReporteOffline = {
  id: string;
  usuarioId?: string;
  latitud?: number;
  longitud?: number;
  departamento?: string;
  provincia?: string;
  distrito?: string;
  fechaInicioSintomas?: string;
  sintomas: string[];
  comentarios?: string;
  fotoUrl?: string;
};

const nombreBaseDatos = "rupa_unquy";
const sqlite = new SQLiteConnection(CapacitorSQLite);
let conexion: SQLiteDBConnection | null = null;

export async function inicializarBaseLocal() {
  if (!Capacitor.isNativePlatform()) return null;
  conexion ??= await sqlite.createConnection(nombreBaseDatos, false, "no-encryption", 1, false);
  await conexion.open();
  await conexion.execute(`
    CREATE TABLE IF NOT EXISTS usuarios_locales (
      id TEXT PRIMARY KEY NOT NULL,
      nombre TEXT NOT NULL,
      dni TEXT NOT NULL UNIQUE,
      correo TEXT NOT NULL UNIQUE,
      rol TEXT NOT NULL DEFAULT 'ciudadano',
      creado_en TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS episodios_epidemiologicos_locales (
      id TEXT PRIMARY KEY NOT NULL,
      datos_json TEXT NOT NULL,
      actualizado_en TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reportes_locales (
      id TEXT PRIMARY KEY NOT NULL,
      datos_json TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      creado_en TEXT NOT NULL,
      sincronizado_en TEXT
    );
    CREATE TABLE IF NOT EXISTS temperaturas_locales (
      id TEXT PRIMARY KEY NOT NULL,
      departamento TEXT NOT NULL,
      provincia TEXT,
      latitud REAL,
      longitud REAL,
      fecha TEXT NOT NULL,
      temperatura REAL NOT NULL,
      periodo TEXT,
      unidad TEXT NOT NULL DEFAULT '°C',
      fuente TEXT NOT NULL DEFAULT 'Open-Meteo',
      actualizado_en TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reportes_locales_estado_idx
      ON reportes_locales (estado);
    CREATE INDEX IF NOT EXISTS temperaturas_locales_departamento_fecha_idx
      ON temperaturas_locales (departamento, fecha);
  `);
  return conexion;
}

export async function guardarReporteLocal(reporte: ReporteOffline) {
  const db = await inicializarBaseLocal();
  if (!db) {
    localStorage.setItem(`rupa-reporte-${reporte.id}`, JSON.stringify(reporte));
    return;
  }
  await db.run(
    `INSERT OR REPLACE INTO reportes_locales
      (id, datos_json, estado, creado_en, sincronizado_en)
     VALUES (?, ?, 'pendiente', ?, NULL)`,
    [reporte.id, JSON.stringify(reporte), new Date().toISOString()],
  );
}

export async function obtenerReportesPendientes(): Promise<ReporteOffline[]> {
  const db = await inicializarBaseLocal();
  if (!db) {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith("rupa-reporte-"))
      .map((key) => localStorage.getItem(key))
      .filter((value): value is string => Boolean(value))
      .map((value) => JSON.parse(value) as ReporteOffline);
  }
  const result = await db.query(
    "SELECT datos_json FROM reportes_locales WHERE estado = 'pendiente' ORDER BY creado_en",
  );
  return (result.values ?? []).map((row) => JSON.parse(row.datos_json) as ReporteOffline);
}

export async function marcarReporteSincronizado(id: string) {
  const db = await inicializarBaseLocal();
  if (!db) {
    localStorage.removeItem(`rupa-reporte-${id}`);
    return;
  }
  await db.run(
    "UPDATE reportes_locales SET estado = 'sincronizado', sincronizado_en = ? WHERE id = ?",
    [new Date().toISOString(), id],
  );
}
