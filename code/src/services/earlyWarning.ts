export type EarlyWarningResult = {
  señal: {
    existe: boolean;
    avisos: number;
    registros: number;
    semanasAnticipacion: number[];
  };
  summary: string;
  model: string;
  generadoEn: string;
};

export async function consultarAlarmaTemprana(departamento?: string) {
  const query = departamento
    ? `?departamento=${encodeURIComponent(departamento)}`
    : "";
  const apiBase = import.meta.env.VITE_API_URL || "";
  const response = await fetch(`${apiBase}/api/alertas-tempranas${query}`);
  if (!response.ok) {
    throw new Error("No se pudo consultar la alarma temprana.");
  }
  return (await response.json()) as EarlyWarningResult;
}
