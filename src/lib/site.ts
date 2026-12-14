const WWW_URL = "https://www.biotinhairproducts.com";

/**
 * On the production deployment the sitemap, robots.txt and canonical links must use the
 * www address: the bare domain 308-redirects to it, and a *.vercel.app address makes Search
 * Console reject the sitemap. So on production an unset, *.vercel.app or bare-domain value
 * is replaced by WWW_URL. Previews and local dev keep what they are given.
 */
function productionSafe(raw: string, fallback: string) {
  const value = raw.trim().replace(/\/+$/, "");
  const env = process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV;
  if (env !== "production") return value || fallback;
  let host = "";
  try {
    host = value ? new URL(value).host : "";
  } catch {
    host = "";
  }
  if (!host || host.endsWith(".vercel.app") || host === new URL(WWW_URL).host.replace(/^www\./, "")) return WWW_URL;
  return value;
}

export const site = {
  name: "Biotin Hair Products",
  tagline: "Honest reviews and guides for healthier, fuller-looking hair",
  url: productionSafe(process.env.NEXT_PUBLIC_SITE_URL ?? "", WWW_URL),
};
