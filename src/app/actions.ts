"use server";
import { type Errors, parseContact } from "@/lib/contact";

export type ContactState = { status: "idle" | "sent" | "invalid" | "failed"; errors: Errors };

// ponytail: honeypot + length caps only. If spam shows up, add Vercel BotID here.
export async function sendContact(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const { data, errors } = parseContact(fd);
  if (Object.keys(errors).length) return { status: "invalid", errors };
  if (fd.get("website")) return { status: "sent", errors: {} }; // bot filled the hidden field: drop it quietly

  const { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM } = process.env;
  if (!RESEND_API_KEY || !CONTACT_TO || !CONTACT_FROM) { console.error("contact: e-mail is not configured"); return { status: "failed", errors: {} }; }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: `Mechron <${CONTACT_FROM}>`, to: CONTACT_TO, reply_to: data.email,
        subject: `${data.reason}: ${data.name}${data.company ? `, ${data.company}` : ""}`,
        text: `${data.message}\n\n${data.name}\n${data.email}${data.company ? `\n${data.company}` : ""}`, // plain text: nothing to escape
      }),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
    return { status: "sent", errors: {} };
  } catch (e) {
    console.error("contact:", e instanceof Error ? e.message : e);
    return { status: "failed", errors: {} };
  }
}
