"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

/**
 * Tarjeta que se inclina en 3D hacia el cursor, con un reflejo de luz que lo sigue.
 * Es CSS (perspectiva + rotación), no WebGL: no suma otra escena 3D a la página.
 * Solo con mouse; en pantallas táctiles y con "reducir movimiento" se queda quieta (ver .tarjeta-3d en globals.css).
 * Los valores se escriben como variables CSS, sin volver a renderizar React en cada movimiento.
 */
export function Tarjeta3D({
  children,
  className = "",
  inclinacion = 9,
}: {
  children: ReactNode;
  className?: string;
  /** Grados máximos de giro en cada eje */
  inclinacion?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function mover(e: PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const caja = el.getBoundingClientRect();
    const x = (e.clientX - caja.left) / caja.width; // 0 a 1
    const y = (e.clientY - caja.top) / caja.height;
    el.style.setProperty("--rx", `${((0.5 - y) * inclinacion * 2).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((x - 0.5) * inclinacion * 2).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    el.dataset.activa = "true";
  }

  function salir() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.dataset.activa = "false";
  }

  return (
    <div ref={ref} onPointerMove={mover} onPointerLeave={salir} className={`tarjeta-3d ${className}`}>
      {children}
    </div>
  );
}
