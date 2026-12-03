// node --test src/lib/contact.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { parseContact } from "./contact.ts";

const form = (o: Record<string, string>) => { const f = new FormData(); for (const k in o) f.set(k, o[k]); return f; };
const ok = { name: "Ada", email: "ada@example.com", company: "", reason: "Press", message: "Hi\nthere" };

test("accepts a complete message and keeps its line breaks", () => {
  const { data, errors } = parseContact(form(ok));
  assert.deepEqual(errors, {});
  assert.equal(data.message, "Hi\nthere");
});
test("flattens line breaks in header fields", () => assert.equal(parseContact(form({ ...ok, name: "Ada\r\nBcc: x@y.z" })).data.name, "Ada Bcc: x@y.z"));
test("rejects address lists, bad reasons, blanks and oversize text", () => {
  for (const email of ["a@b.co,c@d.co", "a@b", "Ada <a@b.co>", ""]) assert.ok(parseContact(form({ ...ok, email })).errors.email, email);
  assert.ok(parseContact(form({ ...ok, reason: "Anything" })).errors.reason);
  assert.ok(parseContact(form({ ...ok, message: "  " })).errors.message);
  assert.ok(parseContact(form({ ...ok, message: "x".repeat(4001) })).errors.message);
  assert.equal(Object.keys(parseContact(new FormData()).errors).length, 4);
});
