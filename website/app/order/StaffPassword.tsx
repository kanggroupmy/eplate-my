"use client";
import { useEffect, useState, type FormEvent } from "react";
import { site } from "@/data/site";

type State = { staff: boolean; chosen: boolean };
async function send(data?: { password?: string; next?: string }): Promise<State> {
  const response = await fetch("/api/auth/password/", data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const body = await response.json().catch(() => ({})) as State & { error?: string };
  if (!response.ok) throw new Error(body.error || "Please try again.");
  return body;
}
const reason = (error: unknown) => error instanceof Error ? error.message : "Please try again.";

/** The second step of staff sign-in: enter the password, or choose it the first time. */
export function StaffPassword({ done, signOut }: { done: () => void; signOut: () => void }) {
  const [state, setState] = useState<State | null>(null), [message, setMessage] = useState("");
  useEffect(() => { send().then(setState).catch((error: unknown) => setMessage(reason(error))); }, []);
  if (!state) return <p role="status">{message || "Loading…"}</p>;
  const other = <p><button className="btn-light" onClick={signOut}>Sign out</button></p>;
  if (!state.staff) return <><p className="notice">Your account does not have access to this page.</p>{other}</>;
  return <><div className="panel">
    <h2>{state.chosen ? "Enter your password" : "Choose your staff password"}</h2>
    {state.chosen ? null : <p>You will need this password and the link in your email each time you sign in. Use at least 12 characters, and don’t reuse your email password.</p>}
    <PasswordForm first={!state.chosen} button={state.chosen ? "Open staff page" : "Save password"} done={done} />
    {state.chosen ? <p className="small">Forgot it? For safety it can’t be reset by email. Ask whoever looks after {site.name} to clear it, then choose a new one here.</p> : null}
  </div>{other}</>;
}

export function ChangePassword() {
  const [saved, setSaved] = useState(false);
  return <section className="panel"><h2>Password</h2><details className="fold"><summary>Change your password</summary><div>
    {saved ? <p role="status">Password changed. Other devices must enter the new one.</p> : <PasswordForm first change button="Change password" done={() => setSaved(true)} />}
  </div></details></section>;
}

function PasswordForm({ first, change, button, done }: { first?: boolean; change?: boolean; button: string; done: () => void }) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget), read = (name: string) => String(data.get(name) || "");
    if (first && read("next") !== read("again")) return setMessage("The two new passwords are different.");
    setBusy(true); setMessage("");
    try { await send({ password: read("password") || undefined, next: first ? read("next") : undefined }); done(); }
    catch (error) { setMessage(reason(error)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={(event) => void submit(event)}>
    {!first || change ? <label className="field">{change ? "Current password" : "Password"}<input name="password" type="password" autoComplete="current-password" required maxLength={200} /></label> : null}
    {first ? <><label className="field">New password<input name="next" type="password" autoComplete="new-password" required minLength={12} maxLength={200} /></label>
      <label className="field">Type it again<input name="again" type="password" autoComplete="new-password" required maxLength={200} /></label></> : null}
    <p role="alert">{message}</p>
    <button className="btn" disabled={busy}>{button}</button>
  </form>;
}
