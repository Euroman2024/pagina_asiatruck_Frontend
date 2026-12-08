/**
 * Número en el formato que exige wa.me: código de país y sin el 0 inicial.
 * Acepta como lo escriba el administrador: "0978954385", "+593 97 895 4385", "593978954385".
 * Un número local de Ecuador (0 + 9 dígitos) se convierte a 593 + 9 dígitos. "" si no hay número.
 */
export function numeroWhatsApp(numero: string | null | undefined): string {
  const digitos = (numero ?? "").replace(/\D/g, "");
  if (/^0\d{9}$/.test(digitos)) return `593${digitos.slice(1)}`;
  return digitos;
}

/** Enlace para abrir el chat, con un mensaje inicial opcional */
export function enlaceWhatsApp(numero: string | null | undefined, mensaje?: string): string | null {
  const limpio = numeroWhatsApp(numero);
  if (!limpio) return null;
  return `https://wa.me/${limpio}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ""}`;
}
