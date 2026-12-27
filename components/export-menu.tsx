"use client";

import { MarkdownManager } from "@tiptap/markdown";
import type { Editor } from "@tiptap/react";
import { Download, FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DEFAULT_TITLE, extensions } from "@/lib/content";

export function ExportMenu({ editor, title }: { editor: Editor; title: string }) {
  function saveMarkdown() {
    const text = new MarkdownManager({ extensions }).serialize(editor.getJSON());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    link.download = `${(title.trim() || DEFAULT_TITLE).replace(/[\\/:*?"<>|]/g, "-")}.md`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Download" title="Download">
          <Download aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onSelect={saveMarkdown}>
          <FileText aria-hidden /> Markdown (.md)
        </DropdownMenuItem>
        {/* Wait for the menu to close, so it isn't on the printed page. */}
        <DropdownMenuItem onSelect={() => setTimeout(() => window.print(), 200)}>
          <Printer aria-hidden /> Print or save as PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
