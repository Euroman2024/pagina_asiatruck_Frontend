// En el navegador: NEXT_PUBLIC_API_URL ("/api" en producción, pasa por el proxy de next.config.ts).
// En el servidor (páginas que se arman en Vercel) se llama directo al backend con BACKEND_URL.
const API_URL = (
  typeof window === "undefined"
    ? (process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000")
    : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000")
)
  .trim()
  .replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Código de error del backend, p. ej. "EMAIL_NO_VERIFICADO" */
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const text = await res.text();

  if (!res.ok) {
    let message = `${init?.method ?? "GET"} ${path} failed with ${res.status}`;
    let code: string | undefined;
    try {
      const body = JSON.parse(text) as { message?: string | string[]; code?: string };
      if (body?.message) {
        message = Array.isArray(body.message) ? body.message.join(". ") : body.message;
      }
      code = body?.code;
    } catch {
      // el body de error no era JSON, se mantiene el mensaje genérico
    }
    throw new ApiError(res.status, message, code);
  }

  if (text.length === 0) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

/** Resultado del envío al sistema de proformas que devuelven los cambios de catálogo del panel */
export type ConSincronizacion = {
  sincronizacionProformas?: { ok: boolean; error?: string; sinConexion?: boolean };
};

/**
 * Aviso para el administrador cuando el cambio quedó en la web pero no llegó al sistema de proformas
 * (los rechazos de proformas ya llegan como error y el cambio no se hace). null si todo fue bien.
 */
export function avisoProformas(respuesta: unknown, reintento: string): string | null {
  const sync = (respuesta as ConSincronizacion | null)?.sincronizacionProformas;
  if (!sync || sync.ok) return null;
  return `El cambio se hizo en la página web, pero no llegó al sistema de proformas (${sync.error ?? "sin respuesta"}). ${reintento}`;
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => apiFetch<T>(path, { ...init, method: "GET" }),
  post: <T>(path: string, body: unknown, init?: RequestInit) =>
    apiFetch<T>(path, { ...init, method: "POST", body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown, init?: RequestInit) =>
    apiFetch<T>(path, { ...init, method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown, init?: RequestInit) =>
    apiFetch<T>(path, { ...init, method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string, init?: RequestInit) => apiFetch<T>(path, { ...init, method: "DELETE" }),
};
