"use client";

import { useEditor, type Editor } from "@tiptap/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { applyContent } from "@/lib/apply-content";
import { callApi, errorText } from "@/lib/client";
import type { Comment, PersonHere, Sync } from "@/lib/collaboration";
import { cleanTitle, DEFAULT_TITLE, extensions } from "@/lib/content";
import type { FullDocument, Snapshot } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { mergeContent, sameContent } from "@/lib/merge";

const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;
const CHECK_DELAY = 5000;

export type OpenDocument = Pick<
  FullDocument,
  "id" | "title" | "content" | "version" | "role" | "ownerName"
>;

/**
 * "failed" is tried again by itself. "blocked" can't be: two people rewrote
 * the same text or access changed, so the person has to choose what to do.
 */
export type SaveState = { state: "saved" | "saving" | "failed" | "blocked"; message?: string };

/** The editor, its autosave, and updates from other people. */
export function useDocumentEditor(doc: OpenDocument) {
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState<SaveState>({ state: "saved" });

  const [people, setPeople] = useState<PersonHere[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);

  // Saving runs outside rendering, so what it needs lives in one ref.
  const save = useRef({
    title: doc.title,
    content: doc.content,
    version: doc.version,
    // What the server had at that version. Merging needs it to see who changed what.
    synced: { title: doc.title, content: doc.content },
    // Sent without an answer. The server may have saved one of them anyway.
    unconfirmed: [] as Snapshot[],
    dirty: false,
    checkpoint: false,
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
    const sent = { title: s.title, content: s.content };
    const { checkpoint } = s;
    try {
      const result = await callApi<{ version: number }>("PATCH", `/api/documents/${doc.id}`, {
        ...sent,
        version: s.version,
        checkpoint,
      });
      s.version = result.version;
      s.synced = sent;
      s.unconfirmed = [];
      if (checkpoint) s.checkpoint = false;
      setStatus({ state: s.dirty ? "saving" : "saved" });
      return true;
    } catch (saveError) {
      s.dirty = true;
      if (s.unconfirmed.at(-1)?.content !== sent.content) s.unconfirmed.push(sent);
      let error = saveError;
      if (error instanceof AppError && error.status === 409) {
        try {
          if (await mergeLatest()) return true; // still dirty, so saveNow sends the result
        } catch (mergeError) {
          error = mergeError;
        }
      }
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

  /** Someone saved first. True if both people's edits fit together. */
  async function mergeLatest(): Promise<boolean> {
    const s = save.current;
    const latest = await callApi<FullDocument>("GET", `/api/documents/${doc.id}`);
    // Our own save can go through while its answer is lost. That isn't another person.
    const ours = s.unconfirmed.some(
      (sent) => cleanTitle(sent.title) === latest.title && sameContent(sent.content, latest.content),
    );
    const base = ours ? latest : s.synced;
    const content = mergeContent(base.content, s.content, latest.content);
    if (!content || !editor) return false;

    const renamed = cleanTitle(s.title) !== cleanTitle(base.title);
    const lostTitle = renamed && ![base.title, cleanTitle(s.title)].includes(latest.title);
    const newTitle = renamed ? s.title : latest.title;
    Object.assign(s, {
      title: newTitle,
      content,
      version: latest.version,
      synced: latest,
      unconfirmed: [],
    });
    setTitle(newTitle);
    replaceContent(editor, content);
    if (lostTitle) {
      toast.warning(`Both edits were kept, but your title replaced "${latest.title}".`);
    } else if (!ours) {
      toast.success("Someone else was editing too. Both sets of changes were kept.");
    }
    return true;
  }

  /**
   * Tells the server this page is open and picks up what changed. A newer
   * version is never put over text that isn't saved yet. The next save merges it.
   */
  const checkIn = useEffectEvent(async () => {
    const s = save.current;
    const busy = () => s.dirty || s.inFlight !== null || s.blocked;
    if (document.hidden || !editor) return;
    try {
      const url = `/api/documents/${doc.id}/sync`;
      const latest = await callApi<Sync>("POST", url, { version: s.version });
      setPeople(latest.people);
      setComments(latest.comments);
      if (busy()) return;
      if (latest.role !== doc.role) return window.location.reload();
      if (!latest.newer || latest.newer.version <= s.version) return;

      const { title: newTitle, content, version } = latest.newer;
      Object.assign(s, { title: newTitle, content, version, synced: latest.newer });
      setTitle(newTitle);
      replaceContent(editor, content);
    } catch (error) {
      // Signed out or access removed: the reload shows the right page.
      // Anything else, like a lost connection, is tried again next time.
      if (error instanceof AppError && [401, 404].includes(error.status) && !busy()) {
        window.location.reload();
      }
    }
  });

  useEffect(() => {
    const check = () => void checkIn();
    const warn = (event: BeforeUnloadEvent) => {
      if (save.current.dirty || save.current.inFlight) event.preventDefault();
    };
    const first = setTimeout(check, 300); // once the editor is ready
    const timer = setInterval(check, CHECK_DELAY);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("beforeunload", warn);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("beforeunload", warn);
    };
  }, []);

  /** Puts an old version back as a normal edit, so it can be undone. */
  function restore(old: Snapshot) {
    if (!editor) return;
    editor.commands.setContent(old.content, { emitUpdate: false });
    save.current.checkpoint = true;
    setTitle(old.title);
    changed({ title: old.title, content: editor.getJSON() });
  }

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

  return {
    editor,
    canEdit,
    title,
    rename,
    status,
    people,
    comments,
    setComments,
    saveNow,
    restore,
    saveAsCopy,
    discard,
  };
}

/** Undo should only undo your own typing, and this isn't a new edit to save. */
function replaceContent(editor: Editor, content: FullDocument["content"]) {
  const tr = applyContent(editor.state, content);
  editor.view.dispatch(tr.setMeta("addToHistory", false).setMeta("preventUpdate", true));
}
