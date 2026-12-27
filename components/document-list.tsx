"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { callApi, errorText } from "@/lib/client";
import type { Role } from "@/lib/documents";

export type ListItem = {
  id: string;
  title: string;
  ownerName: string;
  role: Role;
  updated: string;
};

export function DocumentList({ documents }: { documents: ListItem[] }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
    }
  }

  const create = () =>
    run("create", async () => {
      const { id } = await callApi<{ id: string }>("POST", "/api/documents", {});
      window.location.assign(`/d/${id}`);
    });

  const importFile = (file: File) =>
    run("import", async () => {
      const form = new FormData();
      form.set("file", file);
      const result = await callApi<{ id: string; simplified: boolean }>("POST", "/api/import", form);
      window.location.assign(`/d/${result.id}${result.simplified ? "?simplified=1" : ""}`);
    });

  const remove = (doc: ListItem) => {
    if (!window.confirm(`Delete "${doc.title}" for everyone? This can't be undone.`)) return;
    void run(doc.id, async () => {
      await callApi("DELETE", `/api/documents/${doc.id}`);
      router.refresh();
    });
  };

  const owned = documents.filter((d) => d.role === "owner");
  const shared = documents.filter((d) => d.role !== "owner");

  return (
    <>
      <div className="actions">
        <button className="primary" disabled={busy !== ""} onClick={create}>
          {busy === "create" ? "Creating…" : "New document"}
        </button>
        <button disabled={busy !== ""} onClick={() => fileInput.current?.click()}>
          {busy === "import" ? "Importing…" : "Import file"}
        </button>
        <span className="muted">.txt, .md or .docx, up to 2 MB</span>
        <input
          ref={fileInput}
          type="file"
          accept=".txt,.md,.docx"
          aria-label="File to import"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be picked again
            if (file) void importFile(file);
          }}
        />
      </div>
      {error && <p role="alert" className="error">{error}</p>}

      <section>
        <h2>My documents</h2>
        {owned.length === 0 && (
          <p className="muted">Nothing here yet. Create a document or import a file.</p>
        )}
        <ul className="list">
          {owned.map((doc) => (
            <li key={doc.id}>
              <a className="row" href={`/d/${doc.id}`}>
                <span className="row-title">{doc.title}</span>
                <span className="muted">{doc.updated}</span>
              </a>
              <button
                className="quiet"
                disabled={busy !== ""}
                aria-label={`Delete ${doc.title}`}
                onClick={() => remove(doc)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Shared with me</h2>
        {shared.length === 0 && (
          <p className="muted">Documents other people share with you will show here.</p>
        )}
        <ul className="list">
          {shared.map((doc) => (
            <li key={doc.id}>
              <a className="row" href={`/d/${doc.id}`}>
                <span className="row-title">
                  {doc.title}
                  <small className="muted">
                    From {doc.ownerName} · {doc.role === "editor" ? "Can edit" : "View only"}
                  </small>
                </span>
                <span className="muted">{doc.updated}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
