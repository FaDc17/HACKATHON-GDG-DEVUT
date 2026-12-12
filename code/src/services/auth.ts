export type AuthUser = {
  id: string;
  nombre: string;
  dni: string;
  correo: string;
  rol: "ciudadano" | "administrador";
};

const apiBase = import.meta.env.VITE_API_URL || "";

async function request<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(payload.error || "No se pudo completar la operación.");
  return payload as T;
}

export function registrarUsuario(data: {
  nombre: string;
  dni: string;
  correo: string;
  password: string;
}) {
  return request<AuthUser>("/api/autenticacion/registro", data);
}

export function iniciarSesion(dni: string, password: string) {
  return request<{ usuario: AuthUser }>("/api/autenticacion/login", { dni, password });
}
