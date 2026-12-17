import Link from "next/link";
import { api } from "@/lib/api";
import { getContenido } from "@/lib/contenido";
import { Carousel } from "@/components/home/Carousel";
import { HeroSlogans } from "@/components/home/HeroSlogans";
import { HeroFinder } from "@/components/home/HeroFinder";
import { FotoProducto } from "@/components/FotoProducto";
import { MotorHero } from "@/components/motor3d/MotorHero";
import { Revelar } from "@/components/efectos/Revelar";
import { Contador } from "@/components/efectos/Contador";
import { Tarjeta3D } from "@/components/efectos/Tarjeta3D";
import type { Categoria, Marca, Modelo, Repuesto } from "@/types/catalogo";

export const revalidate = 60;

/**
 * Columnas de la cuadrícula de marcas en tablet y escritorio para que no quede una fila a medias:
 * se elige la cantidad de columnas que divide justo el número de marcas (10 → 2 y 5, 12 → 4 y 6,
 * 9 → 3 y 3); si ninguna lo divide, la que deja la última fila más llena. Clases completas para Tailwind.
 */
function columnasMarcas(cantidad: number) {
  const elegir = (opciones: number[]) =>
    opciones.find((c) => cantidad % c === 0) ??
    opciones.reduce((mejor, c) => (cantidad % c > cantidad % mejor ? c : mejor));
  const tablet: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" };
  const escritorio: Record<number, string> = {
    3: "lg:grid-cols-3",
    4: "lg:grid-cols-4",
    5: "lg:grid-cols-5",
    6: "lg:grid-cols-6",
  };
  return `${tablet[elegir([4, 3, 2])]} ${escritorio[elegir([5, 6, 4, 3])]}`;
}

/** Retraso de cada elemento en la cascada de apertura de la portada (clase .entrada-portada) */
function retraso(ms: number) {
  return { "--retraso": `${ms}ms` } as React.CSSProperties;
}

/** Título de la portada, con la parte resaltada en rojo si aparece dentro del título. */
function TituloPortada({
  titulo,
  resaltado,
  claseResaltado = "text-accent",
}: {
  titulo: string;
  resaltado: string;
  claseResaltado?: string;
}) {
  const inicio = resaltado ? titulo.indexOf(resaltado) : -1;
  if (inicio === -1) return <>{titulo}</>;
  return (
    <>
      {titulo.slice(0, inicio)}
      <span className={claseResaltado}>{resaltado}</span>
      {titulo.slice(inicio + resaltado.length)}
    </>
  );
}

function SectionTitle({ title, href, linkLabel }: { title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-end justify-between">
      <div>
        <span className="mb-2 block h-1 w-10 rounded-full bg-accent" />
        <h2 className="text-2xl font-bold text-primary-dark">{title}</h2>
      </div>
      <Link href={href} className="text-sm font-semibold text-primary hover:text-primary-hover">
        {linkLabel} →
      </Link>
    </div>
  );
}

/** Lista del catálogo; null si el backend no responde (la portada se muestra igual, sin esos datos) */
async function cargarLista<T>(ruta: string): Promise<T[] | null> {
  try {
    return await api.get<T[]>(ruta);
  } catch (error) {
    console.error(`No se pudo cargar ${ruta}:`, error);
    return null;
  }
}

export default async function Home() {
  const [listaRepuestos, listaCategorias, listaMarcas, listaModelos, { inicio }] = await Promise.all([
    cargarLista<Repuesto>("/repuestos"),
    cargarLista<Categoria>("/categorias"),
    cargarLista<Marca>("/marcas"),
    cargarLista<Modelo>("/modelos"),
    getContenido(),
  ]);
  const catalogoNoDisponible = [listaRepuestos, listaCategorias, listaMarcas, listaModelos].some((l) => l === null);
  const repuestos = listaRepuestos ?? [];
  const categorias = listaCategorias ?? [];
  const marcas = listaMarcas ?? [];
  const modelos = listaModelos ?? [];

  const destacados = [...repuestos]
    .sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime())
    .slice(0, 8);

  const categoriaInfo = new Map(
    categorias.map((categoria) => {
      const repuestosDeCategoria = repuestos.filter((r) => r.categoriaId === categoria.id);
      const conFoto = repuestosDeCategoria.find((r) => r.imagenes[0]);
      return [
        categoria.id,
        { imagen: categoria.imagen ?? conFoto?.imagenes[0], cantidad: repuestosDeCategoria.length },
      ];
    }),
  );

  return (
    <main className="flex flex-1 flex-col">
      {catalogoNoDisponible ? (
        <div role="status" className="border-b border-amber-300 bg-amber-50 px-6 py-3 text-center text-sm text-amber-900">
          El catálogo no está disponible en este momento. Inténtalo de nuevo en unos minutos.
        </div>
      ) : null}

      {/* Hero: fondo claro para contrastar con el header rojo */}
      {/* Portada: estudio oscuro con el motor 3D a la derecha (una sola escena 3D en toda la página) */}
      <section className="relative overflow-hidden bg-primary-dark pb-28 text-white">
        {/* Fondo: brillo rojo detrás del motor y cuadrícula técnica tenue */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute right-[-10%] top-[10%] h-[44rem] w-[44rem] rounded-full bg-primary/30 blur-[140px]" />
          <div className="absolute -left-40 bottom-0 h-80 w-80 rounded-full bg-primary/15 blur-[120px]" />
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
              backgroundSize: "56px 56px",
              maskImage: "radial-gradient(ellipse at 65% 45%, black 20%, transparent 70%)",
            }}
          />
        </div>

        <div className="relative mx-auto grid max-w-[96rem] items-center gap-6 px-6 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-4 lg:px-10">
          <div>
            {inicio.slogans.length > 0 ? (
              <div
                className="entrada-portada inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.06] px-4 py-1.5"
                style={retraso(100)}
              >
                <span className="h-2 w-2 rounded-full bg-[#ff5a52]" aria-hidden />
                <HeroSlogans slogans={inicio.slogans} className="text-[#ff8a80]" />
              </div>
            ) : null}
            <h1
              className="entrada-portada mt-5 text-4xl font-extrabold leading-[1.1] tracking-[-0.01em] sm:text-5xl xl:text-6xl"
              style={retraso(250)}
            >
              <TituloPortada titulo={inicio.titulo} resaltado={inicio.tituloResaltado} claseResaltado="text-[#ff5a52]" />
            </h1>
            <p className="entrada-portada mt-5 max-w-xl text-lg text-white/75" style={retraso(450)}>
              {inicio.subtitulo}
            </p>
            <div className="entrada-portada mt-8 flex flex-wrap gap-3" style={retraso(650)}>
              <Link
                href="/repuestos"
                className="inline-flex h-12 items-center justify-center rounded-full bg-accent px-7 text-sm font-bold text-accent-foreground shadow-lg shadow-accent/40 transition-colors duration-200 hover:bg-accent-hover"
              >
                Ver catálogo
              </Link>
              <Link
                href="/categorias"
                className="inline-flex h-12 items-center justify-center rounded-full border-2 border-white/25 px-7 text-sm font-semibold text-white transition-colors duration-200 hover:border-white hover:bg-white/10"
              >
                Ver categorías
              </Link>
            </div>

            {/* Cifras */}
            <div className="entrada-portada mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-7" style={retraso(850)}>
              <div>
                <p className="font-heading text-3xl font-bold">
                  <Contador valor={repuestos.length} sufijo="+" />
                </p>
                <p className="text-sm text-white/65">Repuestos</p>
              </div>
              <div>
                <p className="font-heading text-3xl font-bold">
                  <Contador valor={marcas.length} />
                </p>
                <p className="text-sm text-white/65">Marcas</p>
              </div>
              <div>
                <p className="font-heading text-3xl font-bold">
                  <Contador valor={categorias.length} />
                </p>
                <p className="text-sm text-white/65">Categorías</p>
              </div>
            </div>
          </div>

          <MotorHero categorias={categorias.map(({ id, nombre }) => ({ id, nombre }))} />
        </div>
      </section>

      {/* Buscador por camión: se monta sobre el borde inferior de la portada */}
      <div className="relative z-10 mx-auto -mt-20 w-full max-w-[96rem] px-6 lg:px-10">
        <HeroFinder marcas={marcas} modelos={modelos} categorias={categorias} />
      </div>

      {/* Categorías */}
      {categorias.length > 0 ? (
        <section className="bg-surface">
          <Revelar className="mx-auto w-full max-w-[96rem] px-6 lg:px-10 py-14">
            <SectionTitle title={inicio.tituloCategorias} href="/categorias" linkLabel="Ver todas" />

            <div className="mt-6">
              <Carousel autoPlay intervalMs={3200} scrollAmount={224}>
                {categorias.map((categoria) => {
                  const info = categoriaInfo.get(categoria.id);
                  return (
                    <Tarjeta3D key={categoria.id} className="h-56 w-52 shrink-0 snap-start rounded-xl">
                    <Link
                      href={`/categorias/${categoria.id}`}
                      className="group relative block h-full w-full overflow-hidden rounded-xl border border-primary/10 bg-white shadow-sm transition-shadow duration-300 hover:shadow-2xl hover:shadow-primary/30"
                    >
                      {/* El degradado queda debajo: se ve si no hay foto o si es muy pequeña para fondo */}
                      <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary-dark" />
                      {info?.imagen ? (
                        <FotoProducto
                          fondo
                          src={info.imagen}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : null}

                      <div className="absolute inset-0 bg-gradient-to-t from-primary-dark/90 via-primary-dark/20 to-transparent" />

                      {info?.cantidad ? (
                        <span className="absolute right-3 top-3 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
                          {info.cantidad} {info.cantidad === 1 ? "repuesto" : "repuestos"}
                        </span>
                      ) : null}

                      <div className="absolute inset-x-0 bottom-0 p-4">
                        <span className="mb-2 block h-1.5 w-8 rounded-full bg-accent transition-all group-hover:w-12" />
                        <span className="flex items-center gap-1.5 font-semibold text-white">
                          {categoria.nombre}
                          <span className="translate-x-0 opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100">
                            →
                          </span>
                        </span>
                      </div>
                    </Link>
                    </Tarjeta3D>
                  );
                })}
              </Carousel>
            </div>
          </Revelar>
        </section>
      ) : null}

      {/* Repuestos destacados */}
      {destacados.length > 0 ? (
        <Revelar className="mx-auto w-full max-w-[96rem] px-6 lg:px-10 py-14">
          <SectionTitle title={inicio.tituloDestacados} href="/repuestos" linkLabel="Ver catálogo completo" />

          <div className="mt-6">
            <Carousel autoPlay intervalMs={2800} scrollAmount={304}>
              {destacados.map((repuesto) => (
                <Tarjeta3D key={repuesto.id} className="w-72 shrink-0 snap-start rounded-lg">
                <Link
                  href={`/repuestos/${repuesto.id}`}
                  className="group block h-full rounded-lg border border-primary/10 bg-white p-4 shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-accent hover:shadow-2xl hover:shadow-accent/25"
                >
                  <div className="aspect-square overflow-hidden rounded-md bg-surface">
                    {repuesto.imagenes[0] ? (
                      <FotoProducto
                        src={repuesto.imagenes[0]}
                        alt={repuesto.nombre}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm text-zinc-600">
                        Sin foto
                      </div>
                    )}
                  </div>
                  <p className="mt-3 truncate text-base font-semibold text-primary-dark">
                    {repuesto.nombre}
                  </p>
                  <p className="text-lg font-bold text-primary">${Number(repuesto.precio).toFixed(2)}</p>
                </Link>
                </Tarjeta3D>
              ))}
            </Carousel>
          </div>
        </Revelar>
      ) : null}

      {/* Nosotros */}
      <section className="bg-surface">
        <Revelar className="mx-auto w-full max-w-[96rem] px-6 lg:px-10 py-14">
          <Tarjeta3D className="rounded-2xl" inclinacion={3}>
          <Link href="/nosotros" className="group block">
            <div className="rounded-2xl border border-primary/10 bg-white p-8 shadow-sm transition-[border-color,box-shadow] duration-300 group-hover:border-accent group-hover:shadow-2xl group-hover:shadow-accent/20">
              <span className="mb-2 block h-1 w-10 rounded-full bg-accent" />
              <h2 className="text-2xl font-bold text-primary-dark">{inicio.nosotrosTitulo}</h2>
              <p className="mt-3 max-w-2xl whitespace-pre-line text-zinc-600">{inicio.nosotrosResumen}</p>
              <span className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full border border-primary px-5 text-sm font-semibold text-primary transition-all group-hover:gap-2.5 group-hover:border-accent group-hover:bg-accent group-hover:text-accent-foreground">
                Sobre nosotros
                <span>→</span>
              </span>
            </div>
          </Link>
          </Tarjeta3D>
        </Revelar>
      </section>

      {/* Marcas: aparecen una tras otra */}
      {marcas.length > 0 ? (
        <section className="mx-auto w-full max-w-[96rem] px-6 lg:px-10 py-14">
          <Revelar>
            <SectionTitle title={inicio.tituloMarcas} href="/marcas" linkLabel="Ver todas" />
          </Revelar>
          {/* Columnas elegidas según la cantidad de marcas para que todas las filas queden completas */}
          <div className={`mt-8 grid grid-cols-2 gap-5 ${columnasMarcas(marcas.length)}`}>
            {marcas.map((marca, i) => (
              <Revelar
                key={marca.id}
                retraso={Math.min(i, 10) * 70}
                // En celular (2 columnas), si son impares la última ocupa toda la fila
                className={marcas.length % 2 === 1 && i === marcas.length - 1 ? "col-span-2 sm:col-span-1" : "h-full"}
              >
                <Tarjeta3D className="h-full rounded-2xl" inclinacion={12}>
                  <Link
                    href={`/marcas/${marca.id}`}
                    className="group flex h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-primary/15 bg-white p-6 text-center shadow-sm transition-colors duration-300 hover:border-accent hover:bg-accent hover:shadow-xl hover:shadow-accent/30 sm:h-40"
                  >
                    <span className="font-heading text-xl font-bold text-primary-dark transition-colors duration-300 group-hover:text-accent-foreground sm:text-2xl">
                      {marca.nombre}
                    </span>
                    <span className="text-sm font-semibold text-accent transition-colors duration-300 group-hover:text-accent-foreground">
                      Ver repuestos →
                    </span>
                  </Link>
                </Tarjeta3D>
              </Revelar>
            ))}
          </div>
        </section>
      ) : null}

      {/* CTA final */}
      <section className="relative overflow-hidden bg-primary-dark">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-1/3 md:block">
          <div className="absolute -left-20 top-0 h-full w-40 -skew-x-[35deg] bg-primary" />
          <div className="absolute left-24 top-0 h-full w-8 -skew-x-[35deg] bg-primary-hover" />
        </div>
        <div className="relative mx-auto flex w-full max-w-[96rem] flex-col items-start gap-4 px-6 lg:px-10 py-14 sm:flex-row sm:items-center sm:justify-between md:pl-56">
          <div>
            <h2 className="text-2xl font-bold text-white">{inicio.ctaTitulo}</h2>
            <p className="mt-1 text-sm text-white/75">{inicio.ctaTexto}</p>
          </div>
          <Link
            href="/repuestos"
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-accent px-7 text-sm font-bold text-accent-foreground shadow-lg shadow-black/20 transition-all hover:scale-105 hover:bg-accent-hover"
          >
            Ver catálogo
          </Link>
        </div>
      </section>
    </main>
  );
}
