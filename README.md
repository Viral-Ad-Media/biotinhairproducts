# Biotin Hair Products

Rebuild of biotinhairproducts.com (formerly WordPress) with Next.js 16, Tailwind CSS 4, Neon Postgres (Drizzle ORM) and Better Auth.

## What's here

- **Public site:** home, 17 articles at `/<slug>`, category pages at `/category/<slug>`, `/blog`, sitemap and robots.
- **Admin:** `/admin` is a WordPress-style dashboard (Better Auth email + password). Emails listed in `ADMIN_EMAILS` can register and are always Administrators; everyone else is added from Users → Add New with a WordPress role (Administrator, Editor, Author, Contributor, Subscriber). It includes:
  - Posts with a classic editor, revisions, autosave, bulk edits, categories and tags
  - A Rank Math-style SEO panel with a live 0–100 score. Posts can't be published under the minimum score (80 by default, set in Rank Math SEO → Titles & Meta). Rank Math SEO → SEO Analyzer lists every post's score and what to fix.
  - Media library (crop, rotate, scale), Pages, Comments with moderation
  - Affiliate products with an image, link and a card designer, inserted with `[product id="N"]`
  - Appearance → Menus and Widgets for the header, footer and the box after each post
  - Tools → Redirections (301/302/307/410), Import (WordPress WXR or this site's JSON) and Export
  - Settings → General, Reading and Discussion, plus "Lost your password?" (needs `RESEND_API_KEY` and `EMAIL_FROM`)
- **SEO audit:** `npx tsx scripts/seo-audit.ts --verbose` scores `content/posts` with the same checks as the editor.
- **Content:** starter posts live in `content/posts/*.md`. With a database, they're imported once by `npm run db:seed` and then edited in `/admin`. Without `DATABASE_URL`, the site serves the Markdown files directly (handy for previews).
- **Images:** `public/uploads/` holds the original uploads recovered from the old site, each checked to be a real image with no embedded code. Old `/wp-content/uploads/...` links redirect here.
- **Redirects:** old WordPress URLs (dated permalinks, duplicate posts, categories, tags) 301 to the new pages in `next.config.ts`. Any `*.php` request goes to the home page.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, ADMIN_EMAILS
npm run db:migrate           # create tables in Neon (drizzle/0000_init.sql)
npm run db:seed              # import the posts in content/posts
npm run dev
```

Then open `/admin/login`, choose "Register" with an email from `ADMIN_EMAILS`, and sign in.

Note: the drizzle-kit and seed scripts read `.env` (via dotenv); copy your values there too, or export them in your shell.

## Deploying (Vercel)

Set `BETTER_AUTH_SECRET`, `ADMIN_EMAILS` and (once you have a custom domain) `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` in the project settings. `DATABASE_URL` comes from the Neon integration. Until `BETTER_AUTH_URL` is set, auth uses the Vercel production URL.

Each build runs `npm run db:deploy` first: it applies pending migrations and, on an empty `post` table, imports `content/posts`. If the database can't be read, public pages fall back to `content/posts` instead of failing the build.

## Notes

- The old site was compromised. Nothing from it was carried over except images. Don't copy PHP files or plugins back.
- The articles were rewritten from the old site's titles and topics because no database backup survived. Product reviews describe each product as its brand does; check them against current labels before relying on them.

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `src/lib/automation/handler.ts`, which is the same file in every site in the network; `src/lib/automation/site.ts` holds what is specific to this site.
