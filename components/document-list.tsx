"use client";

import { FileText, Plus, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { callApi, errorText } from "@/lib/client";
import { FILE_TOO_LARGE, MAX_FILE_BYTES } from "@/lib/content";
import type { Role } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";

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
  const [dragging, setDragging] = useState(false);
  const [toDelete, setToDelete] = useState<ListItem | null>(null);

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    try {
      await action();
    } catch (error) {
      toast.error(errorText(error));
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
      // Checked here too, because the host refuses very large uploads with its own error.
      if (file.size > MAX_FILE_BYTES) throw new AppError(413, FILE_TOO_LARGE);
      const form = new FormData();
      form.set("file", file);
      const result = await callApi<{ id: string; simplified: boolean }>("POST", "/api/import", form);
      window.location.assign(`/d/${result.id}${result.simplified ? "?simplified=1" : ""}`);
    });

  const remove = (doc: ListItem) =>
    run(doc.id, async () => {
      await callApi("DELETE", `/api/documents/${doc.id}`);
      toast.success(`Deleted "${doc.title}"`);
      router.refresh();
    });

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy) void importFile(file);
  }

  const owned = documents.filter((d) => d.role === "owner");
  const shared = documents.filter((d) => d.role !== "owner");

  return (
    <div
      className={cn("min-h-[calc(100dvh-4rem)]", dragging && "bg-accent")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={drop}
    >
      <main className="mx-auto w-full max-w-3xl space-y-10 px-4 py-10">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" disabled={busy !== ""} onClick={create}>
            <Plus aria-hidden /> {busy === "create" ? "Creating…" : "New document"}
          </Button>
          <Button
            size="lg"
            variant="outline"
            disabled={busy !== ""}
            onClick={() => fileInput.current?.click()}
          >
            <Upload aria-hidden /> {busy === "import" ? "Importing…" : "Import file"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {dragging ? "Drop to import" : "Or drop a .txt, .md or .docx here, up to 2 MB"}
          </p>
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

        <Section
          title="My documents"
          empty={owned.length === 0 && "Nothing here yet. Create a document or import a file."}
        >
          {owned.map((doc) => (
            <Row key={doc.id} doc={doc}>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground"
                disabled={busy !== ""}
                aria-label={`Delete ${doc.title}`}
                onClick={() => setToDelete(doc)}
              >
                <Trash2 aria-hidden />
              </Button>
            </Row>
          ))}
        </Section>

        <Section
          title="Shared with me"
          empty={shared.length === 0 && "Documents other people share with you will show here."}
        >
          {shared.map((doc) => <Row key={doc.id} doc={doc} />)}
        </Section>
      </main>

      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        title={`Delete "${toDelete?.title}"?`}
        description="It will be deleted for everyone it is shared with. This can't be undone."
        action="Delete"
        onConfirm={() => toDelete && void remove(toDelete)}
      />
    </div>
  );
}

type SectionProps = { title: string; empty: string | false; children: ReactNode };

function Section({ title, empty, children }: SectionProps) {
  return (
    <section className="space-y-3">
      <h2 className="font-medium">{title}</h2>
      {empty ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">{children}</ul>
      )}
    </section>
  );
}

function Row({ doc, children }: { doc: ListItem; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-2 pr-2 first:rounded-t-xl last:rounded-b-xl hover:bg-accent/60">
      <a href={`/d/${doc.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-4">
        <FileText className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{doc.title}</span>
          <span className="block text-sm text-muted-foreground">
            {doc.role !== "owner" && `${doc.ownerName} · `}
            {doc.updated}
          </span>
        </span>
        {doc.role !== "owner" && (
          <Badge variant="secondary">{doc.role === "editor" ? "Can edit" : "View only"}</Badge>
        )}
      </a>
      {children}
    </li>
  );
}
