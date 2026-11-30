import type { Metadata } from "next";
import { Lora, Roboto } from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

const lora = Lora({ subsets: ["latin"], variable: "--font-lora" });
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: Reviews for Top Biotin Hair Products`, template: `%s | ${site.name}` },
  description: site.tagline,
  openGraph: { siteName: site.name, type: "website" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${lora.variable} ${roboto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
