"use client";

import { usePathname } from "next/navigation";
import { enlaceWhatsApp } from "@/lib/whatsapp";

/**
 * Botón flotante para cotizar por WhatsApp: el llamado a la acción siempre visible.
 * El número sale de "Contenido del sitio" (contacto.whatsapp); si está vacío no se muestra.
 * No aparece en el panel de administración.
 */
export function BotonWhatsApp({ numero }: { numero: string }) {
  const ruta = usePathname();
  const enlace = enlaceWhatsApp(numero, "Hola Asiatruk, quisiera cotizar un repuesto.");
  // En la ficha de un repuesto ya está "Cotizar por WhatsApp" con el producto: un solo llamado a la acción
  const fichaDeRepuesto = /^\/repuestos\/[^/]+$/.test(ruta);
  if (!enlace || ruta.startsWith("/admin") || fichaDeRepuesto) return null;

  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Cotizar por WhatsApp (se abre en una ventana nueva)"
      className="group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-[#18783f] pl-4 pr-4 text-white shadow-lg shadow-black/25 transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[#12602f] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:pr-5"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 shrink-0" aria-hidden>
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
        <path d="M8.5 10.5c.5 1.6 1.9 3 3.5 3.5l1.2-1.2 2 1-.5 1.5c-3.3.3-7-3.4-6.7-6.7l1.5-.5 1 2Z" />
      </svg>
      <span className="hidden text-sm font-bold sm:inline">Cotizar por WhatsApp</span>
    </a>
  );
}
