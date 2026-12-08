import type { Metadata } from "next";
import { Geist_Mono, Nunito_Sans, Rubik } from "next/font/google";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BotonWhatsApp } from "@/components/BotonWhatsApp";
import { AccesoRequerido } from "@/components/auth/AccesoRequerido";
import { getContenido } from "@/lib/contenido";
import "./globals.css";

// Tipografía "E-commerce Clean" (skill ui-ux-pro-max): Rubik para títulos, Nunito Sans para el texto.
// next/font las sirve desde el propio sitio (sin pedirlas a Google en cada visita ni saltos de texto).
const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const nunitoSans = Nunito_Sans({
  variable: "--font-nunito",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Asiatruk | Repuestos para camiones",
  description:
    "Catálogo de repuestos para camiones de marcas chinas en Ecuador.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { contacto } = await getContenido();

  return (
    <html
      lang="es"
      className={`${rubik.variable} ${nunitoSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a href="#contenido" className="saltar-contenido">
          Saltar al contenido
        </a>
        <Header />
        <div id="contenido" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          <AccesoRequerido>{children}</AccesoRequerido>
        </div>
        <Footer contacto={contacto} />
        <BotonWhatsApp numero={contacto.whatsapp} />
      </body>
    </html>
  );
}
