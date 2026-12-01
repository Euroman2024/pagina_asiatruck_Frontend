import type { NextConfig } from "next";

// En producción el navegador llama al backend a través de este mismo dominio (/api/...),
// así la cookie de sesión es "de primera parte" y funciona en todos los navegadores
// (Safari bloquea las cookies de otro dominio). BACKEND_URL = dirección real del backend.
// trim(): al pegar el valor en el panel de Vercel se cuelan espacios o tabuladores invisibles
const BACKEND_URL = process.env.BACKEND_URL?.trim().replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    if (!BACKEND_URL) return [];
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/:path*` }];
  },
};

export default nextConfig;
