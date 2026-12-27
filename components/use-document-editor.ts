"use client";

import { useEditor } from "@tiptap/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { callApi, errorText } from "@/lib/client";
import { DEFAULT_TITLE, extensions } from "@/lib/content";
import type { FullDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";

const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;
const CHECK_DELAY = 5000;

export type OpenDocument = Pick<
  FullDocument,
  "id" | "title" | "content" | "version" | "role" | "ownerName"
>;

/**
 * "failed" is tried again by itself. "blocked" can't be: a newer version
 * exists or access changed, so the person has to choose what to do.
 */
export type SaveState = { state: "saved" | "saving" | "failed" | "blocked"; message?: string };

/** The editor, its autosave, and updates from other people. */
export function useDocumentEditor(doc: OpenDocument) {
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState<SaveState>({ state: "saved" });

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
    editable: canEdit && status.state !== "blocked",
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
    setStatus({ state: "saving" });
    clearTimeout(s.timer);
    s.timer = setTimeout(saveNow, SAVE_DELAY);
  }

  function rename(next: string) {
    setTitle(next);
    changed({ title: next });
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
      setStatus({ state: "saving" });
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
      setStatus({ state: s.dirty ? "saving" : "saved" });
      return true;
    } catch (error) {
      s.dirty = true;
      const message = errorText(error);
      if (error instanceof AppError && [403, 404, 409].includes(error.status)) {
        s.blocked = true;
        setStatus({ state: "blocked", message });
      } else {
        setStatus({ state: "failed", message });
        s.timer = setTimeout(saveNow, RETRY_DELAY);
      }
      return false;
    }
  }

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
    const warn = (event: BeforeUnloadEvent) => {
      if (save.current.dirty || save.current.inFlight) event.preventDefault();
    };
    const timer = setInterval(check, CHECK_DELAY);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("beforeunload", warn);
    };
  }, []);

  async function saveAsCopy(): Promise<void> {
    const { id } = await callApi<{ id: string }>("POST", "/api/documents", {
      title: `${save.current.title || DEFAULT_TITLE} (my copy)`,
      content: save.current.content,
    });
    save.current.dirty = false;
    window.location.assign(`/d/${id}`);
  }

  function discard() {
    save.current.dirty = false;
    window.location.reload();
  }

  return { editor, canEdit, title, rename, status, saveNow, saveAsCopy, discard };
}
