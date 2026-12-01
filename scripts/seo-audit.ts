/** Scores every post in content/posts with the Rank Math-style checks. Run: npx tsx scripts/seo-audit.ts [--verbose] */
import { readPostFiles } from "../src/lib/posts";
import { analyzeSeo } from "../src/lib/seo/analyze";

const verbose = process.argv.includes("--verbose");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);

async function main() {
  const posts = await readPostFiles();
  let low = 0;
  for (const p of posts) {
    if (only && p.slug !== only) continue;
    const others = posts.filter((o) => o.slug !== p.slug && o.focusKeyword).map((o) => o.focusKeyword!.toLowerCase());
    const r = analyzeSeo({ ...p, otherFocusKeywords: others, siteHost: "biotinhairproducts.com" });
    if (r.score < 80) low++;
    console.log(`${String(r.score).padStart(3)}  ${p.slug}  (${r.stats.words} words, kw "${p.focusKeyword ?? ""}" ${r.stats.density}%)`);
    if (verbose) for (const c of r.checks.filter((c) => c.result < 1)) console.log(`       ${c.result > 0 ? "!" : "x"} [${c.weight}] ${c.message}`);
  }
  console.log(`\n${low} post(s) under 80`);
  process.exitCode = low ? 1 : 0;
}
main();
