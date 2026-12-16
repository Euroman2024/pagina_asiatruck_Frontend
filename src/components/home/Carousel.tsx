"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMovimientoReducido } from "@/hooks/useMovimientoReducido";

/**
 * Fila deslizable con avance automático opcional.
 * El avance se detiene si el usuario pidió menos movimiento, mientras el cursor o el foco del teclado
 * están dentro, y después de tocarlo en el celular (WCAG 2.2.2: poder pausar lo que se mueve solo).
 */
export function Carousel({
  children,
  autoPlay = false,
  intervalMs = 3000,
  scrollAmount = 320,
}: {
  children: ReactNode;
  autoPlay?: boolean;
  intervalMs?: number;
  scrollAmount?: number;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [cursorDentro, setCursorDentro] = useState(false);
  const [focoDentro, setFocoDentro] = useState(false);
  const [tocado, setTocado] = useState(false);
  const reducido = useMovimientoReducido();
  const pausado = cursorDentro || focoDentro || tocado || reducido;

  function scrollByAmount(amount: number) {
    scrollerRef.current?.scrollBy({ left: amount, behavior: reducido ? "auto" : "smooth" });
  }

  useEffect(() => {
    if (!autoPlay || pausado) return;

    const interval = setInterval(() => {
      const el = scrollerRef.current;
      if (!el || document.hidden) return;

      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      if (atEnd) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        el.scrollBy({ left: scrollAmount, behavior: "smooth" });
      }
    }, intervalMs);

    return () => clearInterval(interval);
  }, [autoPlay, pausado, intervalMs, scrollAmount]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setCursorDentro(true)}
      onMouseLeave={() => setCursorDentro(false)}
      onFocus={() => setFocoDentro(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocoDentro(false);
      }}
      onTouchStart={() => setTocado(true)}
    >
      <div
        ref={scrollerRef}
        className={`no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 py-5 ${reducido ? "" : "scroll-smooth"}`}
      >
        {children}
      </div>

      <BotonFlecha direccion="anterior" onClick={() => scrollByAmount(-scrollAmount)} />
      <BotonFlecha direccion="siguiente" onClick={() => scrollByAmount(scrollAmount)} />
    </div>
  );
}

function BotonFlecha({ direccion, onClick }: { direccion: "anterior" | "siguiente"; onClick: () => void }) {
  const anterior = direccion === "anterior";
  return (
    <button
      type="button"
      aria-label={anterior ? "Anterior" : "Siguiente"}
      onClick={onClick}
      className={`absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/[.08] bg-background text-primary-dark shadow-md transition-colors duration-200 hover:border-accent hover:text-accent md:flex ${
        anterior ? "-left-4" : "-right-4"
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden
      >
        <path d={anterior ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
      </svg>
    </button>
  );
}
