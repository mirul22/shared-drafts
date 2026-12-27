"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { callApi, errorText } from "@/lib/client";
import { DEFAULT_TITLE, extensions } from "@/lib/content";
import type { FullDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { Toolbar } from "./toolbar";
import { UserMenu } from "./user-menu";

const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;
const CHECK_DELAY = 5000;

type Props = {
  doc: Pick<FullDocument, "id" | "title" | "content" | "version" | "role" | "ownerName">;
  notice?: string;
  share: ReactNode;
  userName: string;
};

export function DocumentEditor({ doc, notice, share, userName }: Props) {
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState("Saved");
  const [failed, setFailed] = useState(false);
  // Set when saving can't work any more: a newer version exists, or access changed.
  const [blocked, setBlocked] = useState("");
  const [copyError, setCopyError] = useState("");

  // Saving runs outside rendering, so what it needs lives in one ref.
  const save = useRef({
    title: doc.title,
    content: doc.content,
    version: doc.version,
    dirty: false,
    blocked: false,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    inFlight: null as Promise<boolean> | null,
  });

  const editor = useEditor({
    extensions,
    content: doc.content,
    editable: canEdit && !blocked,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "document",
        role: "textbox",
        "aria-label": "Document text",
        "aria-multiline": "true",
        "aria-readonly": String(!canEdit),
      },
    },
    onUpdate: ({ editor: e }) => changed({ content: e.getJSON() }),
  });

  function changed(change: { title?: string; content?: FullDocument["content"] }) {
    const s = save.current;
    Object.assign(s, change, { dirty: true });
    if (s.blocked) return;
    setStatus("Saving…");
    clearTimeout(s.timer);
    s.timer = setTimeout(saveNow, SAVE_DELAY);
  }

  /** Saves one request at a time until nothing is left. True if all is saved. */
  async function saveNow(): Promise<boolean> {
    const s = save.current;
    clearTimeout(s.timer);
    while (!s.blocked && (s.dirty || s.inFlight)) {
      if (s.inFlight) {
        await s.inFlight;
        continue;
      }
      s.dirty = false;
      setStatus("Saving…");
      s.inFlight = sendChanges();
      const saved = await s.inFlight;
      s.inFlight = null;
      if (!saved) return false;
    }
    return !s.blocked;
  }

  async function sendChanges(): Promise<boolean> {
    const s = save.current;
    try {
      const result = await callApi<{ version: number }>("PATCH", `/api/documents/${doc.id}`, {
        title: s.title,
        content: s.content,
        version: s.version,
      });
      s.version = result.version;
      setFailed(false);
      setStatus(s.dirty ? "Saving…" : "Saved");
      return true;
    } catch (error) {
      s.dirty = true;
      if (error instanceof AppError && [403, 404, 409].includes(error.status)) {
        s.blocked = true;
        setStatus("Not saved");
        setBlocked(error.message);
      } else {
        setFailed(true);
        setStatus(`Not saved. ${errorText(error)}`);
        s.timer = setTimeout(saveNow, RETRY_DELAY);
      }
      return false;
    }
  }

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (save.current.dirty || save.current.inFlight) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  /** Brings in what others saved, but never over text that isn't saved yet. */
  const checkForUpdates = useEffectEvent(async () => {
    const s = save.current;
    const busy = () => s.dirty || s.inFlight !== null || s.blocked;
    if (document.hidden || !editor || busy()) return;
    try {
      const latest = await callApi<FullDocument>("GET", `/api/documents/${doc.id}`);
      if (busy()) return; // they started typing while we were asking
      if (latest.role !== doc.role) return window.location.reload();
      if (latest.version <= s.version) return;

      const { title: newTitle, content, version } = latest;
      Object.assign(s, { title: newTitle, content, version });
      setTitle(newTitle);
      const { from, to } = editor.state.selection;
      editor
        .chain()
        .setMeta("addToHistory", false) // undo should only undo your own typing
        .setContent(content, { emitUpdate: false })
        .setTextSelection({ from, to })
        .run();
    } catch (error) {
      // Signed out or access removed: the reload shows the right page.
      // Anything else, like a lost connection, is tried again next time.
      if (error instanceof AppError && [401, 404].includes(error.status) && !busy()) {
        window.location.reload();
      }
    }
  });

  useEffect(() => {
    const check = () => void checkForUpdates();
    const timer = setInterval(check, CHECK_DELAY);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  async function saveAsCopy() {
    setCopyError("");
    try {
      const { id } = await callApi<{ id: string }>("POST", "/api/documents", {
        title: `${save.current.title || DEFAULT_TITLE} (my copy)`,
        content: save.current.content,
      });
      save.current.dirty = false;
      window.location.assign(`/d/${id}`);
    } catch (error) {
      setCopyError(errorText(error));
    }
  }

  function discard() {
    if (!window.confirm("Discard your unsaved changes?")) return;
    save.current.dirty = false;
    window.location.reload();
  }

  return (
    <>
      <header className="topbar">
        {/* A full page load, so the list and the saved version are never stale. */}
        <a
          href="/"
          onClick={async (event) => {
            if (!save.current.dirty && !save.current.inFlight) return;
            event.preventDefault();
            if (await saveNow()) window.location.assign("/");
          }}
        >
          Documents
        </a>
        <input
          className="title"
          aria-label="Document title"
          maxLength={120}
          placeholder={DEFAULT_TITLE}
          value={title}
          readOnly={!canEdit || blocked !== ""}
          onChange={(e) => {
            setTitle(e.target.value);
            changed({ title: e.target.value });
          }}
          onBlur={() => {
            if (!title.trim()) setTitle(DEFAULT_TITLE);
          }}
        />
        {canEdit ? (
          <span role="status" className={failed || blocked ? "error" : "muted"}>{status}</span>
        ) : (
          <span className="badge">View only</span>
        )}
        {failed && !blocked && <button onClick={saveNow}>Try again</button>}
        {share}
        <UserMenu name={userName} beforeSwitch={saveNow} />
      </header>

      {doc.role !== "owner" && (
        <p className="strip muted">
          Shared by {doc.ownerName}. {canEdit ? "You can edit it." : "You can read it but not change it."}
        </p>
      )}
      {notice && <p className="strip muted">{notice}</p>}
      {blocked && (
        <div role="alert" className="strip warning">
          <p>
            <strong>{blocked}</strong> Your latest changes are still on this page but not saved.
          </p>
          <button className="primary" onClick={saveAsCopy}>Save mine as a copy</button>
          <button onClick={discard}>Discard mine and reload</button>
          {copyError && <p className="error">{copyError}</p>}
        </div>
      )}

      {canEdit && editor && !blocked && <Toolbar editor={editor} />}
      <main className="page">
        <EditorContent editor={editor} />
      </main>
    </>
  );
}
