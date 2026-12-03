"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { type ContactState, sendContact } from "@/app/actions";
import { type Contact, LIMITS, REASONS } from "@/lib/contact";
import { SHOTS, story } from "@/three/story";

const FIELDS: { name: "name" | "email" | "company"; label: string; type: string; auto: string }[] = [
  { name: "name", label: "Name", type: "text", auto: "name" },
  { name: "email", label: "Email", type: "email", auto: "email" },
  { name: "company", label: "Company (optional)", type: "text", auto: "organization" },
];
const idle: ContactState = { status: "idle", errors: {} };

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContact, idle);
  const form = useRef<HTMLFormElement>(null), done = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // with a form on screen the last shot makes room for it, and the eyes stay open until the message is sent
    Object.assign(SHOTS.end, { az: -20, ox: 0.23, oy: -0.02, dist: 1.5, eyes: 1, pd: 1.5, py: 0.27 });
    return () => { story.gaze = null; };
  }, []);
  useEffect(() => {
    if (state.status === "sent") { SHOTS.end.eyes = 0; story.gaze = null; done.current?.focus(); }
    if (state.status === "invalid") form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  if (state.status === "sent") return <div className="sent"><h2 ref={done} tabIndex={-1}>Got it.</h2><p>We’ll write back soon.</p></div>;

  const err = (k: keyof Contact) => state.errors[k] && <span className="err" id={`${k}-err`}>{state.errors[k]}</span>;
  const a11y = (k: keyof Contact) => ({ "aria-invalid": state.errors[k] ? true : undefined, "aria-describedby": state.errors[k] ? `${k}-err` : undefined });
  return (
    <form
      ref={form} className="contact" action={action}
      onSubmit={(e) => { e.preventDefault(); if (pending) return; const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }} // keeps what was typed if sending fails
      onFocus={(e) => { const r = e.target.getBoundingClientRect(); story.gaze = { x: ((r.left + r.width / 2) / innerWidth) * 2 - 1, y: ((r.top + r.height / 2) / innerHeight) * 2 - 1 }; }}
      onBlur={() => { story.gaze = null; }}
    >
      <h2>Put it to work.</h2>
      <div className="fields">
        {FIELDS.map((f) => (
          <label key={f.name} className={f.name}><span>{f.label}</span>
            <input name={f.name} type={f.type} autoComplete={f.auto} maxLength={LIMITS[f.name]} required={f.name !== "company"} {...a11y(f.name)} />{err(f.name)}
          </label>
        ))}
        <fieldset {...a11y("reason")}>
          <legend>What brings you here?</legend>
          <div className="chips">{REASONS.map((r) => <label key={r}><input type="radio" name="reason" value={r} required /><span>{r}</span></label>)}</div>
          {err("reason")}
        </fieldset>
        <label className="message"><span>The work</span><textarea name="message" rows={3} maxLength={LIMITS.message} required {...a11y("message")} />{err("message")}</label>
        <input className="trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      </div>
      <button className="btn solid" aria-disabled={pending}>{pending ? "Sending" : "Send message"}</button>
      <p className="note" role="status">{state.status === "failed" ? "That didn’t send. Your message is still here, so try again in a minute." : ""}</p>
    </form>
  );
}
