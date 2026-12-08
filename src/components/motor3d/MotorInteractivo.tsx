"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { PIEZAS, PIEZA_POR_ID, normalizar, type IdPieza } from "./partes";

// three.js solo se descarga en el navegador y cuando la sección se acerca a la pantalla
const MotorEscena = dynamic(() => import("./MotorEscena"), {
  ssr: false,
  loading: () => <Cargando />,
});

interface CategoriaBasica {
  id: string;
  nombre: string;
}

function Cargando() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-white/60">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-accent" />
        <span className="text-sm">Cargando motor 3D…</span>
      </div>
    </div>
  );
}

const CONSULTA_MOVIMIENTO = "(prefers-reduced-motion: reduce)";
function suscribirMovimiento(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA_MOVIMIENTO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}
function movimientoReducido() {
  return window.matchMedia(CONSULTA_MOVIMIENTO).matches;
}

function soportaWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Sección "Explora el motor": motor diésel en 3D que se puede girar, encender y desarmar.
 * Cada pieza lleva a su categoría del catálogo.
 */
export function MotorInteractivo({ categorias }: { categorias: CategoriaBasica[] }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false); // ya se acercó una vez: se monta el 3D
  const [visible, setVisible] = useState(false); // está en pantalla: se dibuja
  const [webgl, setWebgl] = useState(true);
  const reducido = useSyncExternalStore(suscribirMovimiento, movimientoReducido, () => false);

  const [seleccion, setSeleccion] = useState<IdPieza | null>(null);
  const [hover, setHover] = useState<IdPieza | null>(null);
  const [explosionado, setExplosionado] = useState(false);
  const [encendido, setEncendido] = useState(false);
  const [reinicio, setReinicio] = useState(0);

  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    let comprobado = false;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        setVisible(entrada.isIntersecting);
        if (entrada.isIntersecting && !comprobado) {
          comprobado = true;
          setWebgl(soportaWebGL());
          setCerca(true);
        }
      },
      { rootMargin: "300px 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const onSeleccionar = useCallback((id: IdPieza | null) => setSeleccion(id), []);
  const onHover = useCallback((id: IdPieza | null) => setHover(id), []);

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
    <section className="relative overflow-hidden bg-primary-dark text-white">
      {/* Brillo rojo de fondo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-1/4 h-[36rem] w-[36rem] rounded-full bg-primary/25 blur-[120px]"
      />
      <div className="relative mx-auto w-full max-w-[96rem] px-6 py-16 lg:px-10">
        <div className="max-w-2xl">
          <span className="mb-2 block h-1 w-10 rounded-full bg-accent" />
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Explora el motor de un camión</h2>
          <p className="mt-3 text-white/70">
            Gíralo, enciéndelo y desármalo. Toca cualquier pieza para ver qué hace y encontrar sus repuestos.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
          {/* Lienzo 3D */}
          <div
            ref={contenedor}
            className="relative h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_center,_#343942_0%,_#1f2329_70%)] sm:h-[460px] lg:h-[560px]"
          >
            {!webgl ? (
              <div className="flex h-full items-center justify-center p-6 text-center text-white/70">
                Tu navegador no puede mostrar gráficos 3D. Elige una pieza de la lista para conocerla.
              </div>
            ) : cerca ? (
              <MotorEscena
                seleccion={seleccion}
                onSeleccionar={onSeleccionar}
                onHover={onHover}
                explosionado={explosionado}
                encendido={encendido}
                reducido={reducido}
                activo={visible}
                reinicio={reinicio}
              />
            ) : (
              <Cargando />
            )}

            {/* Pieza bajo el cursor */}
            <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-2">
              <span
                className={`rounded-full bg-black/50 px-3 py-1.5 text-sm font-semibold backdrop-blur transition-opacity ${
                  hover ? "opacity-100" : "opacity-0"
                }`}
              >
                {hover ? PIEZA_POR_ID[hover].nombre : " "}
              </span>
            </div>
            <p className="pointer-events-none absolute right-4 top-4 text-xs text-white/50">
              Arrastra para girar · Toca una pieza
            </p>

            {/* Controles */}
            <div className="absolute bottom-3 right-3 flex flex-wrap justify-end gap-2">
              <BotonControl activo={encendido} onClick={() => setEncendido((v) => !v)}>
                <span className={`h-2 w-2 rounded-full ${encendido ? "animate-pulse bg-green-400" : "bg-white/40"}`} />
                {encendido ? "Apagar" : "Encender"}
              </BotonControl>
              <BotonControl activo={explosionado} onClick={() => setExplosionado((v) => !v)}>
                {explosionado ? "Armar" : "Desarmar"}
              </BotonControl>
              <BotonControl
                onClick={() => {
                  setSeleccion(null);
                  setExplosionado(false);
                  setReinicio((n) => n + 1);
                }}
              >
                Restablecer
              </BotonControl>
            </div>
          </div>

          {/* Panel de la pieza */}
          <div className="flex flex-col gap-4">
            <div className="min-h-[13rem] rounded-2xl border border-white/10 bg-white/[.04] p-6">
              {pieza ? (
                <div key={pieza.id} className="animate-[aparecer_.3s_ease-out]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                      Pieza {indice + 1} de {PIEZAS.length}
                    </span>
                    <div className="flex gap-1">
                      <BotonFlecha etiqueta="Pieza anterior" onClick={() => mover(-1)}>
                        ←
                      </BotonFlecha>
                      <BotonFlecha etiqueta="Pieza siguiente" onClick={() => mover(1)}>
                        →
                      </BotonFlecha>
                    </div>
                  </div>
                  <h3 className="mt-2 text-2xl font-bold">{pieza.nombre}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/70">{pieza.descripcion}</p>
                  <Link
                    href={enlaces[pieza.id].href}
                    className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-accent-foreground shadow-lg shadow-accent/30 transition-all hover:scale-105 hover:bg-accent-hover"
                  >
                    {enlaces[pieza.id].texto}
                    <span aria-hidden>→</span>
                  </Link>
                </div>
              ) : (
                <div>
                  <h3 className="text-lg font-bold">Elige una pieza</h3>
                  <p className="mt-2 text-sm text-white/70">
                    Toca el motor o una de las piezas de abajo. Pulsa <strong>Desarmar</strong> para ver las piezas
                    internas, como los pistones y el cigüeñal.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSeleccion(PIEZAS[0].id)}
                    className="mt-5 inline-flex h-10 items-center rounded-full border border-white/20 px-5 text-sm font-semibold transition-colors hover:border-accent hover:text-accent"
                  >
                    Empezar el recorrido →
                  </button>
                </div>
              )}
            </div>

            {/* Lista de piezas: también sirve con teclado y en pantallas pequeñas */}
            <ul className="flex flex-wrap gap-2" aria-label="Piezas del motor">
              {PIEZAS.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={seleccion === p.id}
                    onClick={() => setSeleccion(seleccion === p.id ? null : p.id)}
                    onMouseEnter={() => setHover(p.id)}
                    onMouseLeave={() => setHover(null)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      seleccion === p.id
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-white/15 text-white/80 hover:border-accent hover:text-white"
                    }`}
                  >
                    {p.nombre}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function BotonControl({
  activo,
  onClick,
  children,
}: {
  activo?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-bold backdrop-blur transition-colors ${
        activo
          ? "border-accent bg-accent text-accent-foreground"
          : "border-white/20 bg-black/40 text-white hover:border-accent"
      }`}
    >
      {children}
    </button>
  );
}

function BotonFlecha({ etiqueta, onClick, children }: { etiqueta: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-sm transition-colors hover:border-accent hover:text-accent"
    >
      {children}
    </button>
  );
}
