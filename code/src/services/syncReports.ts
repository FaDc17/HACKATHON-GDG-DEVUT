import {
  marcarReporteSincronizado,
  obtenerReportesPendientes,
  type ReporteOffline,
} from "./localDatabase";

const apiBase = import.meta.env.VITE_API_URL || "";

function apiPayload(reporte: ReporteOffline) {
  return {
    id: reporte.id,
    usuario_id: reporte.usuarioId,
    latitud: reporte.latitud,
    longitud: reporte.longitud,
    departamento: reporte.departamento,
    provincia: reporte.provincia,
    distrito: reporte.distrito,
    fecha_inicio_sintomas: reporte.fechaInicioSintomas,
    sintomas: reporte.sintomas,
    comentarios: reporte.comentarios,
    foto_url: reporte.fotoUrl,
  };
}

export async function sincronizarReportesPendientes() {
  if (!navigator.onLine) return { enviados: 0, pendientes: true };

  let enviados = 0;
  for (const reporte of await obtenerReportesPendientes()) {
    try {
      const response = await fetch(`${apiBase}/api/reportes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiPayload(reporte)),
      });
      if (!response.ok) continue;
      await marcarReporteSincronizado(reporte.id);
      enviados += 1;
    } catch {
      break;
    }
  }
  return { enviados, pendientes: false };
}

export function activarSincronizacionAutomatica() {
  const sincronizar = () => void sincronizarReportesPendientes();
  window.addEventListener("online", sincronizar);
  sincronizar();
  return () => window.removeEventListener("online", sincronizar);
}
