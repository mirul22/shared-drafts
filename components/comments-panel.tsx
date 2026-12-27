"use client";

import { Check, MessageSquare } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { callApi, errorText } from "@/lib/client";
import type { Comment } from "@/lib/collaboration";
import { PersonAvatar } from "./person-avatar";

type Props = {
  documentId: string;
  comments: Comment[];
  onChange: (comments: Comment[]) => void;
};

function selectedText(): string {
  const selection = window.getSelection();
  const inDocument = selection?.anchorNode?.parentElement?.closest(".document");
  return inDocument ? selection!.toString().trim().slice(0, 300) : "";
}

export function CommentsPanel({ documentId, comments, onChange }: Props) {
  const [quote, setQuote] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(method: "POST" | "DELETE", path: string, data?: unknown): Promise<boolean> {
    setBusy(true);
    try {
      const url = `/api/documents/${documentId}/comments${path}`;
      onChange((await callApi<{ comments: Comment[] }>(method, url, data)).comments);
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await send("POST", "", { quote, body })) {
      setBody("");
      setQuote("");
    }
  }

  return (
    <Sheet onOpenChange={(open) => open && setQuote(selectedText())}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size={comments.length ? "default" : "icon"}
          aria-label={`Comments (${comments.length})`}
          title="Comments"
        >
          <MessageSquare aria-hidden /> {comments.length > 0 && comments.length}
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0">
        <SheetHeader className="border-b">
          <SheetTitle>Comments</SheetTitle>
          <SheetDescription>Select some text first to comment on it.</SheetDescription>
        </SheetHeader>
        <ul className="flex-1 space-y-5 overflow-y-auto p-4">
          {comments.length === 0 && <li className="text-sm text-muted-foreground">No comments yet.</li>}
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3 text-sm">
              <PersonAvatar name={comment.author} />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium">{comment.author}</p>
                {comment.quote && <Quote text={comment.quote} />}
                <p className="wrap-anywhere whitespace-pre-wrap">{comment.body}</p>
              </div>
              {comment.canResolve && (
                <Button
                  variant="ghost"
                  size="icon"
                  title="Resolve"
                  aria-label={`Resolve comment by ${comment.author}`}
                  disabled={busy}
                  onClick={() => send("DELETE", `/${comment.id}`)}
                >
                  <Check aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
        <form className="space-y-2 border-t p-4" onSubmit={add}>
          {quote && <Quote text={quote} />}
          <Label htmlFor="comment">Add a comment</Label>
          <Textarea
            id="comment"
            required
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <Button disabled={busy}>Comment</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function Quote({ text }: { text: string }) {
  return (
    <blockquote className="line-clamp-3 border-l-2 border-primary pl-2 text-sm text-muted-foreground">
      {text}
    </blockquote>
  );
}
