"use client";

import { diffWordsWithSpace } from "diff";
import { History, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { callApi, errorText } from "@/lib/client";
import { plainText } from "@/lib/content";
import type { Revision, Snapshot } from "@/lib/documents";
import { cn } from "@/lib/utils";

type Entry = { id: number; savedAt: string; savedBy: string };
type Props = {
  documentId: string;
  beforeOpen: () => Promise<boolean>;
  onRestore: (old: Snapshot) => void;
};

const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

export function HistoryPanel({ documentId, beforeOpen, onRestore }: Props) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<{ id: number; revision: Revision } | null>(null);
  const url = `/api/documents/${documentId}/revisions`;

  async function select(id: number) {
    try {
      setSelected({ id, revision: await callApi<Revision>("GET", `${url}/${id}`) });
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  async function show(next: boolean) {
    if (!next) return setOpen(false);
    if (!(await beforeOpen())) return;
    try {
      const { revisions } = await callApi<{ revisions: Entry[] }>("GET", url);
      setEntries(revisions);
      setSelected(null);
      setOpen(true);
      await select(revisions[0].id);
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  function restore() {
    if (!selected) return;
    onRestore(selected.revision);
    setOpen(false);
    toast.success("Version restored. The one before it is still in history.");
  }

  return (
    <Sheet open={open} onOpenChange={show}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Version history" title="Version history">
          <History aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        <SheetHeader className="border-b">
          <SheetTitle>Version history</SheetTitle>
          <SheetDescription>Pick a version to see what changed in it.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <ul className="max-h-48 shrink-0 overflow-y-auto border-b p-2 sm:max-h-none sm:w-60 sm:border-r sm:border-b-0">
            {entries.map((entry, index) => (
              <li key={entry.id}>
                <button
                  aria-current={selected?.id === entry.id}
                  className={cn(
                    "w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-accent",
                    selected?.id === entry.id && "bg-accent",
                  )}
                  onClick={() => select(entry.id)}
                >
                  {when.format(new Date(entry.savedAt))}
                  <span className="block text-muted-foreground">
                    {entry.savedBy}
                    {index === 0 && " · Current"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            {selected && <Changes revision={selected.revision} />}
          </div>
        </div>
        {selected && selected.id !== entries[0]?.id && (
          <div className="border-t p-4 text-right">
            <Button onClick={restore}>
              <RotateCcw aria-hidden /> Restore this version
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Changes({ revision: { title, content, previous } }: { revision: Revision }) {
  const text = plainText(content);
  const before = previous ? plainText(previous.content) : text;
  const parts = diffWordsWithSpace(before, text);
  const note = !previous
    ? "The first version."
    : previous.title !== title
      ? `Renamed from "${previous.title}".`
      : before === text && "No words changed. Only the formatting did.";

  return (
    <article className="space-y-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <p className="leading-relaxed whitespace-pre-wrap">
        {parts.map((part, i) =>
          part.added ? (
            <ins key={i} className="rounded bg-added px-0.5 no-underline">{part.value}</ins>
          ) : part.removed ? (
            <del key={i} className="rounded bg-removed px-0.5">{part.value}</del>
          ) : (
            <span key={i}>{part.value}</span>
          ),
        )}
      </p>
    </article>
  );
}
