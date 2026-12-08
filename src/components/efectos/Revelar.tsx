"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Muestra su contenido con un leve desplazamiento hacia arriba cuando entra en pantalla.
 * `retraso` (ms) permite escalonar varios elementos. Sin animación si el usuario pidió menos movimiento
 * (lo resuelve el CSS de .revelar en globals.css).
 */
export function Revelar({
  children,
  retraso = 0,
  className = "",
}: {
  children: ReactNode;
  retraso?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisible(true);
          observador.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible}
      style={{ transitionDelay: `${retraso}ms` }}
      className={`revelar ${className}`}
    >
      {children}
    </div>
  );
}
