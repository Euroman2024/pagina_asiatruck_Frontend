"use client"; // Los límites de error deben ser componentes de cliente

import { useEffect } from "react";
import Link from "next/link";

/**
 * Pantalla para errores inesperados (por ejemplo, el backend no responde):
 * en lugar de la página 500 del navegador se muestra un mensaje y se puede reintentar.
 */
export default function ErrorPagina({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 items-center justify-center bg-surface px-6 py-24">
      <div className="max-w-md text-center">
        <span className="mx-auto mb-4 block h-1 w-10 rounded-full bg-accent" />
        <h1 className="text-2xl font-bold text-primary-dark">No pudimos cargar esta página</h1>
        <p className="mt-3 text-zinc-600">
          El catálogo no responde en este momento. Puede ser algo pasajero: inténtalo de nuevo en unos segundos.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            Reintentar
          </button>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full border-2 border-primary-dark/15 px-6 text-sm font-semibold text-primary-dark transition-colors hover:border-accent hover:text-accent"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
