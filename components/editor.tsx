"use client";

import { EditorContent } from "@tiptap/react";
import { ArrowLeft, Check, CloudOff, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorText } from "@/lib/client";
import { DEFAULT_TITLE } from "@/lib/content";
import { ConfirmDialog } from "./confirm-dialog";
import { HistoryPanel } from "./history-panel";
import { Toolbar } from "./toolbar";
import { useDocumentEditor, type OpenDocument, type SaveState } from "./use-document-editor";
import { UserMenu } from "./user-menu";

type Props = { doc: OpenDocument; notice?: string; share: ReactNode; userName: string };

export function DocumentEditor({ doc, notice, share, userName }: Props) {
  const { editor, canEdit, title, rename, status, saveNow, restore, saveAsCopy, discard } =
    useDocumentEditor(doc);
  const [discarding, setDiscarding] = useState(false);
  const blocked = status.state === "blocked";

  return (
    <>
      <div className="sticky top-0 z-10 border-b bg-card">
        <header className="flex items-center gap-2 border-b px-3 py-2">
          <Button asChild variant="ghost" size="icon">
            {/* A full page load, so the list is never stale. */}
            <a
              href="/"
              aria-label="Documents"
              onClick={async (event) => {
                if (status.state === "saved") return;
                event.preventDefault();
                if (await saveNow()) window.location.assign("/");
              }}
            >
              <ArrowLeft aria-hidden />
            </a>
          </Button>
          <input
            className="h-9 min-w-0 flex-1 truncate rounded-md px-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Document title"
            maxLength={120}
            placeholder={DEFAULT_TITLE}
            value={title}
            readOnly={!canEdit || blocked}
            onChange={(e) => rename(e.target.value)}
            onBlur={() => !title.trim() && rename(DEFAULT_TITLE)}
          />
          {canEdit ? <SaveStatus status={status} /> : <Badge variant="secondary">View only</Badge>}
          {status.state === "failed" && (
            <Button variant="outline" size="sm" onClick={saveNow}>Try again</Button>
          )}
          {canEdit && !blocked && (
            <HistoryPanel documentId={doc.id} beforeOpen={saveNow} onRestore={restore} />
          )}
          {share}
          <UserMenu name={userName} beforeSwitch={saveNow} />
        </header>
        {canEdit && editor && !blocked && <Toolbar editor={editor} />}
      </div>

      <main className="mx-auto w-full max-w-[816px] space-y-4 px-2 py-6 sm:px-4">
        {doc.role !== "owner" && (
          <p className="px-2 text-sm text-muted-foreground">
            Shared by {doc.ownerName}.{" "}
            {canEdit ? "You can edit it." : "You can read it but not change it."}
          </p>
        )}
        {notice && <p className="px-2 text-sm text-muted-foreground">{notice}</p>}
        {blocked && (
          <Alert>
            <TriangleAlert aria-hidden />
            <AlertTitle>{status.message}</AlertTitle>
            <AlertDescription>
              <p>Your latest changes are still on this page but not saved.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => saveAsCopy().catch((error) => toast.error(errorText(error)))}
                >
                  Save mine as a copy
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDiscarding(true)}>
                  Discard mine and reload
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        <EditorContent editor={editor} className="rounded-xl border bg-card" />
      </main>

      <ConfirmDialog
        open={discarding}
        onClose={() => setDiscarding(false)}
        title="Discard your unsaved changes?"
        description="The page will reload with the newest saved version."
        action="Discard"
        onConfirm={discard}
      />
    </>
  );
}

function SaveStatus({ status }: { status: SaveState }) {
  const [Icon, label] = {
    saved: [Check, "Saved"] as const,
    saving: [LoaderCircle, "Saving…"] as const,
    failed: [CloudOff, `Not saved. ${status.message}`] as const,
    blocked: [CloudOff, "Not saved"] as const,
  }[status.state];
  const bad = status.state === "failed" || status.state === "blocked";
  return (
    <span
      role="status"
      className={`flex items-center gap-1.5 text-sm ${bad ? "text-destructive" : "text-muted-foreground"}`}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={bad ? "" : "max-sm:sr-only"}>{label}</span>
    </span>
  );
}
