"use client";

import { useRef, useState, type FormEvent } from "react";
import { callApi, errorText } from "@/lib/client";
import type { Share, ShareRole, User } from "@/lib/documents";

type Props = { documentId: string; initialShares: Share[]; people: User[] };

export function ShareDialog({ documentId, initialShares, people }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const [shares, setShares] = useState(initialShares);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(method: "PUT" | "DELETE", body: unknown): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const result = await callApi<{ shares: Share[] }>(
        method,
        `/api/documents/${documentId}/shares`,
        body,
      );
      setShares(result.shares);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await change("PUT", { email, role })) setEmail("");
  }

  function open() {
    dialog.current?.showModal();
    emailInput.current?.focus();
  }

  return (
    <>
      <button className="primary" onClick={open}>
        Share{shares.length > 0 ? ` (${shares.length})` : ""}
      </button>
      <dialog ref={dialog} aria-labelledby="share-title">
        <div className="dialog-head">
          <h2 id="share-title">Share this document</h2>
          <button className="quiet" onClick={() => dialog.current?.close()}>Close</button>
        </div>

        <form className="share-form" onSubmit={add}>
          <label>
            Email
            <input
              ref={emailInput}
              type="email"
              required
              list="people"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Access
            <select value={role} onChange={(e) => setRole(e.target.value as ShareRole)}>
              <option value="editor">Can edit</option>
              <option value="viewer">View only</option>
            </select>
          </label>
          <button className="primary" disabled={busy}>Add</button>
          <datalist id="people">
            {people.map((p) => <option key={p.id} value={p.email}>{p.name}</option>)}
          </datalist>
        </form>
        <p className="muted">Demo accounts: {people.map((p) => p.email).join(", ")}</p>
        {error && <p role="alert" className="error">{error}</p>}

        <h3>People with access</h3>
        {shares.length === 0 && <p className="muted">Only you can open this document.</p>}
        <ul className="list">
          {shares.map((share) => (
            <li key={share.id}>
              <span className="row-title">
                {share.name}
                <small className="muted">{share.email}</small>
              </span>
              <select
                aria-label={`Access for ${share.name}`}
                value={share.role}
                disabled={busy}
                onChange={(e) => change("PUT", { email: share.email, role: e.target.value })}
              >
                <option value="editor">Can edit</option>
                <option value="viewer">View only</option>
              </select>
              <button
                className="quiet"
                disabled={busy}
                aria-label={`Remove ${share.name}`}
                onClick={() => change("DELETE", { userId: share.id })}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
