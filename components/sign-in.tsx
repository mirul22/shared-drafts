"use client";

import { useState } from "react";
import { callApi, errorText } from "@/lib/client";
import type { User } from "@/lib/documents";

export function SignIn({ users }: { users: User[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(userId: string) {
    setBusy(true);
    setError("");
    try {
      await callApi("POST", "/api/session", { userId });
      window.location.reload(); // stay on the same link, now signed in
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <main className="narrow">
      <h1>Shared Drafts</h1>
      <p className="muted">
        This is a demo, so there are no passwords. Pick a person to continue.
      </p>
      <ul className="list">
        {users.map((user) => (
          <li key={user.id}>
            <button className="row" disabled={busy} onClick={() => signIn(user.id)}>
              <span>{user.name}</span>
              <span className="muted">{user.email}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="error">{error}</p>}
    </main>
  );
}
