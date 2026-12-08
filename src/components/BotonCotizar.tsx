import { enlaceWhatsApp } from "@/lib/whatsapp";

/**
 * "Cotizar por WhatsApp" de un repuesto: abre el chat con el nombre y el código ya escritos,
 * así el vendedor sabe de qué pieza se trata sin preguntar. Sin número configurado no se muestra.
 */
export function BotonCotizar({
  whatsapp,
  nombre,
  sku,
  sinStock,
  className = "",
}: {
  whatsapp: string;
  nombre: string;
  sku: string;
  sinStock: boolean;
  className?: string;
}) {
  const mensaje = sinStock
    ? `Hola Asiatruk, quisiera saber cuándo tendrán disponible: ${nombre} (código ${sku}).`
    : `Hola Asiatruk, quisiera cotizar: ${nombre} (código ${sku}).`;
  const enlace = enlaceWhatsApp(whatsapp, mensaje);
  if (!enlace) return null;

  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-full border-2 border-[#18783f] px-6 text-sm font-bold text-[#18783f] transition-colors duration-200 hover:bg-[#18783f] hover:text-white ${className}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden>
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
        <path d="M8.5 10.5c.5 1.6 1.9 3 3.5 3.5l1.2-1.2 2 1-.5 1.5c-3.3.3-7-3.4-6.7-6.7l1.5-.5 1 2Z" />
      </svg>
      {sinStock ? "Consultar disponibilidad" : "Cotizar por WhatsApp"}
      <span className="sr-only">(se abre en una ventana nueva)</span>
    </a>
  );
}
