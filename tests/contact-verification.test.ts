import { test } from "node:test";
import assert from "node:assert/strict";

// Import only after supplying a dummy mail key; no real services are contacted.
process.env.RESEND_API_KEY = "re_test_dummy";


test("verification gates email delivery and allows a fresh retry", async () => {
  const { sendEmail } = await import("../app/(my-app)/lib/actions");
  const originalFetch = globalThis.fetch;
  const originalWarn = console.warn;
  const savedSecret = process.env.TURNSTILE_SECRET_KEY;
  const savedHosts = process.env.TURNSTILE_ALLOWED_HOSTNAMES;
  const logs: unknown[][] = [];
  console.warn = (...args) => { logs.push(args); };
  process.env.TURNSTILE_SECRET_KEY = "private-test-secret";
  process.env.TURNSTILE_ALLOWED_HOSTNAMES = "pedroamartins.pt";
  let emails = 0;
  let verification: () => Response = () => Response.json({ success: true, hostname: "pedroamartins.pt", action: "contact" });
  globalThis.fetch = async (input) => {
    if (String(input).includes("challenges.cloudflare.com")) return verification();
    if (String(input).includes("api.resend.com")) {
      emails++;
      return Response.json({ id: "mock-email" });
    }
    throw new Error("Unexpected network request");
  };
  const submit = (token = "private-test-token") => {
    const data = new FormData();
    data.set("name", "Test visitor");
    data.set("email", "visitor@example.com");
    data.set("message", "Private test message");
    data.set("cf-turnstile-response", token);
    return sendEmail({}, data);
  };
  try {
    assert.equal((await submit("")).success, false);
    delete process.env.TURNSTILE_SECRET_KEY;
    assert.equal((await submit()).success, false);
    process.env.TURNSTILE_SECRET_KEY = "private-test-secret";
    for (const body of [
      { success: false, "error-codes": ["timeout-or-duplicate"] },
      { success: true, hostname: "attacker.example", action: "contact" },
      { success: true, hostname: "pedroamartins.pt", action: "login" },
      null,
    ]) {
      verification = () => Response.json(body);
      assert.equal((await submit()).success, false);
    }
    verification = () => new Response("unavailable", { status: 503 });
    assert.equal((await submit()).success, false);
    verification = () => { throw new DOMException("timeout", "TimeoutError"); };
    const rejected = await submit();
    assert.equal(rejected.success, false);
    assert.equal(rejected.inputs?.message, "Private test message");
    assert.equal(emails, 0);
    verification = () => Response.json({ success: true, hostname: "pedroamartins.pt", action: "contact" });
    assert.equal((await submit("fresh-token")).success, true);
    assert.ok(emails >= 1);
    const diagnostics = JSON.stringify(logs);
    for (const sensitive of ["private-test-secret", "private-test-token", "Private test message", "visitor@example.com"]) {
      assert.equal(diagnostics.includes(sensitive), false);
    }
  } finally {
    globalThis.fetch = originalFetch;
    console.warn = originalWarn;
    if (savedSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = savedSecret;
    if (savedHosts === undefined) delete process.env.TURNSTILE_ALLOWED_HOSTNAMES;
    else process.env.TURNSTILE_ALLOWED_HOSTNAMES = savedHosts;
  }
});
