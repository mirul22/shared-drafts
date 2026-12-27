"use client";

import { Check, Link2, UserPlus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi, errorText } from "@/lib/client";
import type { Share, ShareRole, User } from "@/lib/documents";
import { AccessSelect } from "./access-select";
import { PersonAvatar } from "./person-avatar";

type Props = { documentId: string; initialShares: Share[]; people: User[] };

export function ShareDialog({ documentId, initialShares, people }: Props) {
  const [shares, setShares] = useState(initialShares);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function change(method: "PUT" | "DELETE", body: unknown): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const url = `/api/documents/${documentId}/shares`;
      setShares((await callApi<{ shares: Share[] }>(method, url, body)).shares);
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

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      setCopied(true);
    } catch {
      setError("Couldn't copy the link. Copy it from the address bar instead.");
    }
  }

  const suggestions = people.filter((p) => !shares.some((s) => s.id === p.id));

  return (
    <Dialog onOpenChange={() => setCopied(false)}>
      <DialogTrigger asChild>
        <Button aria-label="Share">
          <UserPlus aria-hidden /> <span className="hidden sm:inline">Share</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Share this document</DialogTitle>
          <DialogDescription>People you add see it under &quot;Shared with me&quot;.</DialogDescription>
        </DialogHeader>

        <form className="space-y-2" onSubmit={add}>
          <Label htmlFor="share-email">Email</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="share-email"
              className="min-w-40 flex-1"
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <AccessSelect label="Access" value={role} onChange={setRole} />
            <Button disabled={busy}>Add</Button>
          </div>
          {suggestions.length > 0 && (
            <p className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
              Demo people:
              {suggestions.map((p) => (
                <Button key={p.id} type="button" size="sm" variant="ghost" onClick={() => setEmail(p.email)}>
                  {p.email}
                </Button>
              ))}
            </p>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>

        <div className="space-y-2">
          <h3 className="text-sm font-medium">People with access</h3>
          {shares.length === 0 && (
            <p className="text-sm text-muted-foreground">Only you can open this document.</p>
          )}
          <ul className="space-y-2">
            {shares.map((share) => (
              <li key={share.id} className="flex items-center gap-2">
                <PersonAvatar name={share.name} />
                <span className="min-w-0 flex-1 text-sm">
                  {share.name}
                  <span className="block truncate text-muted-foreground">{share.email}</span>
                </span>
                <AccessSelect
                  label={`Access for ${share.name}`}
                  value={share.role}
                  disabled={busy}
                  onChange={(next) => change("PUT", { email: share.email, role: next })}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={`Remove ${share.name}`}
                  onClick={() => change("DELETE", { userId: share.id })}
                >
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </div>

        <Button variant="outline" onClick={copyLink}>
          {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
          {copied ? "Link copied" : "Copy link"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
