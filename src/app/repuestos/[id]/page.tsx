import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { api, ApiError } from "@/lib/api";
import { getContenido } from "@/lib/contenido";
import { RepuestoGallery } from "@/components/RepuestoGallery";
import { BotonComprar } from "@/components/BotonComprar";
import { BotonCotizar } from "@/components/BotonCotizar";
import type { Repuesto } from "@/types/catalogo";

export const revalidate = 3600;

export async function generateStaticParams() {
  // Si el backend no responde al compilar, las fichas se generan al visitarlas (no falla el despliegue)
  const repuestos = await api.get<Repuesto[]>("/repuestos").catch(() => [] as Repuesto[]);
  return repuestos.map((repuesto) => ({ id: repuesto.id }));
}

async function getRepuesto(id: string): Promise<Repuesto | null> {
  try {
    return await api.get<Repuesto | null>(`/repuestos/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error; // otros errores: pantalla de error con "Reintentar"
  }
}

/** Disponibilidad con ícono y texto (no solo color) */
function Disponibilidad({ stock }: { stock: number }) {
  const estado =
    stock <= 0
      ? { texto: "Sin stock por ahora", clase: "bg-zinc-100 text-zinc-700", icono: "M6 18 18 6M6 6l12 12" }
      : stock <= 3
        ? { texto: `Últimas ${stock} unidades`, clase: "bg-amber-50 text-amber-900", icono: "M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" }
        : { texto: `${stock} disponibles`, clase: "bg-emerald-50 text-emerald-900", icono: "m5 12 5 5L20 7" };
  return (
    <p className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${estado.clase}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
        <path d={estado.icono} />
      </svg>
      {estado.texto}
    </p>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const repuesto = await getRepuesto(id);

  if (!repuesto) {
    return { title: "Repuesto no encontrado | Asiatruk" };
  }

  return {
    title: `${repuesto.nombre} | Asiatruk`,
    description:
      repuesto.descripcion ?? `Repuesto ${repuesto.nombre}, SKU ${repuesto.sku}.`,
  };
}

export default async function RepuestoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [repuesto, { contacto }] = await Promise.all([getRepuesto(id), getContenido()]);

  if (!repuesto) {
    notFound();
  }

  const sinStock = repuesto.stock <= 0;
  const compatibilidad = repuesto.compatibilidad ?? [];
  // Marcas asignadas sin un modelo concreto: se muestran solo con el nombre de la marca
  const marcasSinModelo = (repuesto.marcas ?? []).filter(
    (m) => !compatibilidad.some((c) => c.modelo.marcaId === m.id),
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-14">
      {/* Dónde estoy: inicio > repuestos > categoría */}
      <nav aria-label="Ruta de navegación" className="mb-8 text-sm text-zinc-600">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-accent">
              Inicio
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/repuestos" className="hover:text-accent">
              Repuestos
            </Link>
          </li>
          {repuesto.categoria ? (
            <>
              <li aria-hidden>/</li>
              <li>
                <Link href={`/categorias/${repuesto.categoria.id}`} className="hover:text-accent">
                  {repuesto.categoria.nombre}
                </Link>
              </li>
            </>
          ) : null}
          <li aria-hidden>/</li>
          <li aria-current="page" className="max-w-[16rem] truncate font-semibold text-primary-dark">
            {repuesto.nombre}
          </li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <RepuestoGallery images={repuesto.imagenes} nombre={repuesto.nombre} />

        <div>
          {repuesto.categoria ? (
            <p className="text-sm font-semibold uppercase tracking-wide text-accent">{repuesto.categoria.nombre}</p>
          ) : null}
          <h1 className="mt-1 text-3xl font-bold text-primary-dark">{repuesto.nombre}</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Código: <span className="font-mono font-semibold text-primary-dark">{repuesto.sku}</span>
          </p>

          <div className="mt-6 flex flex-wrap items-end gap-x-3 gap-y-1">
            <p className="text-4xl font-bold text-primary-dark">${Number(repuesto.precio).toFixed(2)}</p>
            <p className="pb-1 text-sm text-zinc-600">+ IVA</p>
          </div>
          <div className="mt-3">
            <Disponibilidad stock={repuesto.stock} />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <BotonComprar sinStock={sinStock} className="w-full sm:w-auto sm:min-w-44" />
            <BotonCotizar
              whatsapp={contacto.whatsapp}
              nombre={repuesto.nombre}
              sku={repuesto.sku}
              sinStock={sinStock}
              className="w-full sm:w-auto"
            />
          </div>

          {repuesto.descripcion ? (
            <p className="mt-8 whitespace-pre-line leading-relaxed text-zinc-700">{repuesto.descripcion}</p>
          ) : null}

          {compatibilidad.length > 0 || marcasSinModelo.length > 0 ? (
            <div className="mt-10">
              <h2 className="text-lg font-semibold text-primary-dark">Compatible con</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {marcasSinModelo.map((m) => (
                  <li
                    key={m.id}
                    className="rounded-full border border-black/[.08] px-3 py-1 text-sm text-zinc-700 dark:border-white/[.145] dark:text-zinc-300"
                  >
                    {m.nombre}
                  </li>
                ))}
                {compatibilidad.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-full border border-black/[.08] px-3 py-1 text-sm text-zinc-700 dark:border-white/[.145] dark:text-zinc-300"
                  >
                    {c.modelo.marca?.nombre ? `${c.modelo.marca.nombre} ` : ""}
                    {c.modelo.nombre}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
