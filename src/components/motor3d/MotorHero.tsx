"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMovimientoReducido } from "@/hooks/useMovimientoReducido";
import { PIEZAS, PIEZA_POR_ID, normalizar, type IdPieza } from "./partes";

// three.js solo se descarga en el navegador
const MotorEscena = dynamic(() => import("./MotorEscena"), {
  ssr: false,
  loading: () => <Cargando />,
});

interface CategoriaBasica {
  id: string;
  nombre: string;
}

const GIRO = Math.PI / 4; // 45° por cada pulsación de las flechas

function Cargando() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-white/60">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-accent motion-reduce:animate-none" />
        <span className="text-sm">Cargando motor 3D…</span>
      </div>
    </div>
  );
}

function soportaWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

const CONSULTA_TACTIL = "(pointer: coarse)";
function suscribirTactil(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA_TACTIL);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

/**
 * Motor 3D de la portada: se arma solo al cargar, sigue al mouse, se gira (arrastrando o con las
 * flechas), se enciende, se desarma, y cada pieza lleva a su categoría del catálogo.
 * En pantallas táctiles el dedo desplaza la página y se gira con las flechas.
 */
export function MotorHero({ categorias }: { categorias: CategoriaBasica[] }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const reducido = useMovimientoReducido();
  const tactil = useSyncExternalStore(suscribirTactil, () => window.matchMedia(CONSULTA_TACTIL).matches, () => false);

  const [seleccion, setSeleccion] = useState<IdPieza | null>(null);
  const [hover, setHover] = useState<IdPieza | null>(null);
  const [explosionado, setExplosionado] = useState(false);
  const [encendido, setEncendido] = useState(false);
  const [reinicio, setReinicio] = useState(0);
  const [giro, setGiro] = useState<{ id: number; angulo: number }>({ id: 0, angulo: 0 });

  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    let comprobado = false;
    const observador = new IntersectionObserver(([entrada]) => {
      setVisible(entrada.isIntersecting);
      if (entrada.isIntersecting && !comprobado) {
        comprobado = true;
        setWebgl(soportaWebGL());
      }
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const onSeleccionar = useCallback((id: IdPieza | null) => setSeleccion(id), []);
  const onHover = useCallback((id: IdPieza | null) => setHover(id), []);
  const girar = (direccion: 1 | -1) => setGiro((g) => ({ id: g.id + 1, angulo: direccion * GIRO }));

  /** Categoría del catálogo de cada pieza (por nombre) o, si no hay, búsqueda por texto */
  const enlaces = useMemo(() => {
    const normalizadas = categorias.map((c) => ({ ...c, clave: normalizar(c.nombre) }));
    return Object.fromEntries(
      PIEZAS.map((pieza) => {
        const categoria = pieza.categorias
          .map((palabra) => normalizadas.find((c) => c.clave.includes(palabra)))
          .find(Boolean);
        return [
          pieza.id,
          categoria
            ? { href: `/categorias/${categoria.id}`, texto: `Ver repuestos de ${categoria.nombre}` }
            : { href: `/repuestos?q=${encodeURIComponent(pieza.buscar)}`, texto: "Buscar en el catálogo" },
        ];
      }),
    ) as Record<IdPieza, { href: string; texto: string }>;
  }, [categorias]);

  const pieza = seleccion ? PIEZA_POR_ID[seleccion] : null;
  const indice = seleccion ? PIEZAS.findIndex((p) => p.id === seleccion) : -1;
  const mover = (paso: number) =>
    setSeleccion(PIEZAS[(Math.max(indice, 0) + paso + PIEZAS.length) % PIEZAS.length].id);

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={contenedor}
        className="relative h-[340px] sm:h-[440px] lg:h-[560px]"
        role="group"
        aria-label="Motor diésel en 3D: elige una pieza para ver qué hace"
      >
        {!webgl ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-white/70">
            Tu navegador no puede mostrar gráficos 3D. Usa “Recorrer piezas” para conocer el motor.
          </div>
        ) : (
          <MotorEscena
            seleccion={seleccion}
            onSeleccionar={onSeleccionar}
            onHover={onHover}
            explosionado={explosionado}
            encendido={encendido}
            reducido={reducido}
            activo={visible}
            reinicio={reinicio}
            entrada={!reducido}
            tactil={tactil}
            giro={giro}
          />
        )}

        {/* Pieza bajo el cursor */}
        <span
          aria-hidden
          className={`pointer-events-none absolute left-2 top-2 rounded-full bg-black/55 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur transition-opacity duration-200 ${
            hover ? "opacity-100" : "opacity-0"
          }`}
        >
          {hover ? PIEZA_POR_ID[hover].nombre : " "}
        </span>

        {/* Ficha de la pieza elegida (en pantallas grandes, sobre el motor) */}
        {pieza ? (
          <div
            key={pieza.id}
            className="absolute left-2 top-14 hidden w-80 animate-[aparecer_.3s_ease-out] rounded-2xl border border-white/10 bg-black/60 p-5 text-white backdrop-blur-md motion-reduce:animate-none lg:block"
          >
            <FichaPieza
              pieza={pieza}
              indice={indice}
              enlace={enlaces[pieza.id]}
              onMover={mover}
              onCerrar={() => setSeleccion(null)}
            />
          </div>
        ) : null}

        {/* Controles */}
        <div className="absolute inset-x-0 bottom-2 flex flex-wrap items-center justify-center gap-2 lg:justify-end">
          <BotonIcono etiqueta="Girar a la izquierda" onClick={() => girar(-1)}>
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </BotonIcono>
          <BotonIcono etiqueta="Girar a la derecha" onClick={() => girar(1)}>
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
            <path d="M21 3v5h-5" />
          </BotonIcono>
          <BotonControl activo={encendido} onClick={() => setEncendido((v) => !v)}>
            <span className={`h-2 w-2 rounded-full ${encendido ? "bg-green-400" : "bg-white/50"}`} aria-hidden />
            {encendido ? "Apagar" : "Encender"}
          </BotonControl>
          <BotonControl activo={explosionado} onClick={() => setExplosionado((v) => !v)}>
            {explosionado ? "Armar" : "Desarmar"}
          </BotonControl>
          <BotonControl onClick={() => (pieza ? setSeleccion(null) : setSeleccion(PIEZAS[0].id))}>
            {pieza ? "Cerrar" : "Recorrer piezas"}
          </BotonControl>
          <BotonIcono
            etiqueta="Restablecer vista"
            onClick={() => {
              setSeleccion(null);
              setExplosionado(false);
              setReinicio((n) => n + 1);
            }}
          >
            <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
            <path d="M8 16H3v5" />
          </BotonIcono>
        </div>
      </div>

      <p className="text-center text-xs text-white/60 lg:text-right">
        {tactil ? "Usa las flechas para girarlo y toca una pieza" : "Arrastra para girarlo · Haz clic en una pieza"}
      </p>

      {/* Ficha de la pieza en celulares y tabletas (debajo del motor) */}
      {pieza ? (
        <div className="rounded-2xl border border-white/10 bg-white/[.06] p-5 text-white lg:hidden">
          <FichaPieza
            pieza={pieza}
            indice={indice}
            enlace={enlaces[pieza.id]}
            onMover={mover}
            onCerrar={() => setSeleccion(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

function FichaPieza({
  pieza,
  indice,
  enlace,
  onMover,
  onCerrar,
}: {
  pieza: (typeof PIEZAS)[number];
  indice: number;
  enlace: { href: string; texto: string };
  onMover: (paso: number) => void;
  onCerrar: () => void;
}) {
  return (
    <div aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#ff8a80]">
          Pieza {indice + 1} de {PIEZAS.length}
        </span>
        <div className="flex gap-1">
          <BotonFlecha etiqueta="Pieza anterior" onClick={() => onMover(-1)} d="m15 18-6-6 6-6" />
          <BotonFlecha etiqueta="Pieza siguiente" onClick={() => onMover(1)} d="m9 18 6-6-6-6" />
          <BotonFlecha etiqueta="Cerrar" onClick={onCerrar} d="M18 6 6 18M6 6l12 12" />
        </div>
      </div>
      <h3 className="mt-2 text-xl font-bold">{pieza.nombre}</h3>
      <p className="mt-2 text-sm leading-relaxed text-white/80">{pieza.descripcion}</p>
      <Link
        href={enlace.href}
        className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover"
      >
        {enlace.texto}
        <span aria-hidden>→</span>
      </Link>
    </div>
  );
}

function BotonControl({ activo, onClick, children }: { activo?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-xs font-bold backdrop-blur transition-colors duration-200 ${
        activo ? "border-accent bg-accent text-accent-foreground" : "border-white/20 bg-black/45 text-white hover:border-accent"
      }`}
    >
      {children}
    </button>
  );
}

function BotonIcono({ etiqueta, onClick, children }: { etiqueta: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur transition-colors duration-200 hover:border-accent"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function BotonFlecha({ etiqueta, onClick, d }: { etiqueta: string; onClick: () => void; d: string }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 transition-colors duration-200 hover:border-accent"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
        <path d={d} />
      </svg>
    </button>
  );
}
