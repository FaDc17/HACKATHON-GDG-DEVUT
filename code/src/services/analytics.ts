export type GraphicsData = {
  casosPorDepartamento: Array<{ departamento: string; casos: number }>;
  casosPorAnio: Array<{ anio: number; casos: number }>;
};

const apiBase = import.meta.env.VITE_API_URL || "";

export async function consultarGraficos() {
  const response = await fetch(`${apiBase}/api/reportes/graficos`);
  if (!response.ok) throw new Error("No se pudieron cargar los datos epidemiológicos.");
  return (await response.json()) as GraphicsData;
}
