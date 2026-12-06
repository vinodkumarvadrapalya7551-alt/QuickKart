"use client";

import { useState } from "react";

type SetupResponse = { secret: string; otpauthUri: string };

export default function AdminMfaSetup() {
  const [setup, setSetup] = useState<SetupResponse | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function beginSetup() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/mfa/setup", { method: "POST", cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || "Could not start MFA setup");
      setSetup(body);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start MFA setup");
    } finally {
      setBusy(false);
    }
  }

  async function verifySetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const setupResponse = await fetch("/api/admin/mfa/setup", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const setupBody = await setupResponse.json();
      if (!setupResponse.ok) throw new Error(setupBody.error?.message || "MFA setup failed");

      const loginResponse = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const loginBody = await loginResponse.json();
      if (!loginResponse.ok) throw new Error(loginBody.error?.message || "MFA verification failed");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "MFA setup failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-auth-card">
      <p className="eyebrow">ADMIN SECURITY</p>
      <h2>Set up an authenticator</h2>
      <p>Admin tools require an authenticator code and an allow-listed network.</p>
      {!setup ? (
        <button className="checkout-button" type="button" disabled={busy} onClick={beginSetup}>
          {busy ? "Starting…" : "Start MFA setup"}
        </button>
      ) : (
        <form onSubmit={verifySetup}>
          <label className="mfa-secret">
            Add this key to your authenticator app
            <code>{setup.secret}</code>
          </label>
          <p className="mfa-uri">{setup.otpauthUri}</p>
          <label className="mfa-code">
            Six-digit authenticator code
            <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
          </label>
          <button className="checkout-button" type="submit" disabled={busy || code.length !== 6}>
            {busy ? "Verifying…" : "Verify and open admin"}
          </button>
        </form>
      )}
      {message && <p className="form-message" role="alert">{message}</p>}
    </section>
  );
}
