// Shared by the form (limits, options) and the server action (validation).
export const REASONS = ["A task to automate", "Investment", "Press", "Joining the team", "Something else"] as const;
export const LIMITS = { name: 120, email: 200, company: 160, message: 4000 } as const;

export type Contact = { name: string; email: string; company: string; reason: string; message: string };
export type Errors = Partial<Record<keyof Contact, string>>;

const line = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "").replace(/[\r\n\t]+/g, " ").trim(); // one line: these reach e-mail headers

export function parseContact(fd: FormData): { data: Contact; errors: Errors } {
  const message = fd.get("message");
  const data: Contact = {
    name: line(fd.get("name")), email: line(fd.get("email")), company: line(fd.get("company")), reason: line(fd.get("reason")),
    message: (typeof message === "string" ? message : "").trim(),
  };
  const errors: Errors = {};
  if (!data.name) errors.name = "Enter your name.";
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(data.email)) errors.email = "Enter an email we can reply to.";
  if (!(REASONS as readonly string[]).includes(data.reason)) errors.reason = "Pick one.";
  if (!data.message) errors.message = "Tell us about the work.";
  for (const k of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) if (data[k].length > LIMITS[k]) errors[k] = `Keep it under ${LIMITS[k]} characters.`;
  return { data, errors };
}
