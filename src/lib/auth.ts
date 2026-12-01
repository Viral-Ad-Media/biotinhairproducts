import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { cache } from "react";
import { db, schema } from "@/db";
import { sendEmail } from "@/lib/email";
import { can, isRole, type Capability, type Role } from "@/lib/roles";

const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const isAdminEmail = (email: string) => adminEmails.includes(email.toLowerCase());

// BETTER_AUTH_URL wins; on Vercel, fall back to the project's production URL so sign-in works before it's set.
const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);

export const auth = betterAuth({
  baseURL,
  // Better Auth needs a database; without DATABASE_URL the admin area is simply unavailable.
  database: db
    ? drizzleAdapter(db, {
        provider: "pg",
        schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
      })
    : undefined,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    // "Lost your password?" sends a link to /admin/reset-password (needs RESEND_API_KEY and EMAIL_FROM).
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Password reset",
        text: `Someone asked to reset the password for ${user.email}.\n\nTo set a new password, open this link (it expires in 1 hour):\n${url}\n\nIf this wasn't you, ignore this email and nothing will change.`,
      });
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Self sign-up is limited to ADMIN_EMAILS (they become Administrators). Everyone else is added
        // by an Administrator from Users > Add New, which keeps the role picked there.
        before: async (u, ctx) => {
          if (isAdminEmail(u.email)) return { data: { ...u, role: "admin" } };
          if (ctx?.path === "/admin/create-user") return { data: u };
          throw new APIError("FORBIDDEN", { message: "Sign-up is limited to site admins." });
        },
      },
    },
  },
  plugins: [admin({ defaultRole: "subscriber", adminRoles: ["admin"] }), nextCookies()],
});

export type AdminSession = {
  user: { id: string; name: string; email: string; image?: string | null; role: Role };
};

/** The signed-in user, with their WordPress-style role. ADMIN_EMAILS are always Administrators. */
export const getUserSession = cache(async (): Promise<AdminSession | null> => {
  if (!db) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const raw = (session.user as { role?: string | null }).role;
  const role: Role = isAdminEmail(session.user.email) ? "admin" : isRole(raw) ? raw : "subscriber";
  return { user: { id: session.user.id, name: session.user.name, email: session.user.email, image: session.user.image, role } };
});

/** Signed-in user allowed into /admin (every role can reach the dashboard and their profile). */
export async function getAdminSession() {
  return getUserSession();
}

/** For server actions: the session if the user has the capability, else null. */
export async function requireCap(cap: Capability) {
  const s = await getUserSession();
  return s && can(s.user.role, cap) ? s : null;
}
