import type { Metadata, Viewport } from "next";
import { Lora, Roboto } from "next/font/google";
import { getOptions } from "@/lib/options";
import { site } from "@/lib/site";
import "./globals.css";

const lora = Lora({ subsets: ["latin"], variable: "--font-lora" });
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto" });

/** Site title and tagline come from Settings → General. */
export async function generateMetadata(): Promise<Metadata> {
  const { blogname, blogdescription } = await getOptions();
  return {
    metadataBase: new URL(site.url),
    title: { default: `${blogname}: Reviews for Top Biotin Hair Products`, template: `%s | ${blogname}` },
    description: blogdescription,
    applicationName: blogname,
    openGraph: { siteName: blogname, type: "website", locale: "en_US" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#f72585" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${lora.variable} ${roboto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
