"use client";

import { useEffect, useRef, useState } from "react";

/** Número que cuenta desde 0 hasta `valor` la primera vez que aparece en pantalla */
export function Contador({ valor, sufijo = "", duracion = 1400 }: { valor: number; sufijo?: string; duracion?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [actual, setActual] = useState(valor);

  useEffect(() => {
    const el = ref.current;
    if (!el || valor <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cuadro = 0;
    const observador = new IntersectionObserver(([entrada]) => {
      if (!entrada.isIntersecting) return;
      observador.disconnect();
      const inicio = performance.now();
      const avanzar = (ahora: number) => {
        const t = Math.min(1, (ahora - inicio) / duracion);
        setActual(Math.round(valor * (1 - (1 - t) ** 3))); // frena al final
        if (t < 1) cuadro = requestAnimationFrame(avanzar);
      };
      cuadro = requestAnimationFrame(avanzar);
    });
    observador.observe(el);
    return () => {
      observador.disconnect();
      cancelAnimationFrame(cuadro);
    };
  }, [valor, duracion]);

  return (
    <span ref={ref} className="tabular-nums">
      {actual}
      {sufijo}
    </span>
  );
}
