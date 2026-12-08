"use client";

import { useEffect, useState } from "react";
import { useMovimientoReducido } from "@/hooks/useMovimientoReducido";

/** Frases que se alternan sobre el título. Con "reducir movimiento" se queda fija la primera. */
export function HeroSlogans({ slogans, className = "text-white" }: { slogans: string[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const reducido = useMovimientoReducido();

  useEffect(() => {
    if (slogans.length <= 1 || reducido) return;

    let timeout: ReturnType<typeof setTimeout>;
    const interval = setInterval(() => {
      setVisible(false);
      timeout = setTimeout(() => {
        setIndex((i) => (i + 1) % slogans.length);
        setVisible(true);
      }, 300);
    }, 3500);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [slogans.length, reducido]);

  return (
    <p
      className={`text-sm font-semibold transition-opacity duration-300 ${className} ${
        visible || reducido ? "opacity-100" : "opacity-0"
      }`}
    >
      {slogans[reducido ? 0 : index]}
    </p>
  );
}
