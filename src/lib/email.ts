/** Sends mail through Resend's HTTP API. Needs RESEND_API_KEY and EMAIL_FROM (an address on a domain verified in Resend). */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!emailConfigured()) {
    throw new Error("Email isn't set up. Add RESEND_API_KEY and EMAIL_FROM to the environment.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!res.ok) throw new Error(`Email failed to send (${res.status}): ${await res.text()}`);
}
