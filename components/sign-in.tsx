"use client";

import { ChevronRight, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { callApi, errorText } from "@/lib/client";
import type { User } from "@/lib/documents";
import { PersonAvatar } from "./person-avatar";

const ABOUT: Record<string, string> = {
  ana: "Owns the sample document",
  ben: "Can edit it",
  chloe: "Can only view it",
};

export function SignIn({ users }: { users: User[] }) {
  const [busy, setBusy] = useState(false);

  async function signIn(userId: string) {
    setBusy(true);
    try {
      await callApi("POST", "/api/session", { userId });
      window.location.reload(); // stay on the same link, now signed in
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 p-6">
      <div className="space-y-2">
        <FileText className="size-8 text-primary" aria-hidden />
        <h1 className="text-2xl font-semibold tracking-tight">Shared Drafts</h1>
        <p className="text-muted-foreground">
          Write together without losing anyone&apos;s work. This is a demo with no passwords, so
          pick a person to continue.
        </p>
      </div>
      <ul className="divide-y rounded-xl border bg-card">
        {users.map((user) => (
          <li key={user.id}>
            <button
              className="flex w-full items-center gap-3 p-4 text-left hover:bg-accent disabled:opacity-50"
              disabled={busy}
              onClick={() => signIn(user.id)}
            >
              <PersonAvatar name={user.name} />
              <span className="flex-1">
                {user.name}
                <span className="block text-sm text-muted-foreground">{ABOUT[user.id]}</span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
