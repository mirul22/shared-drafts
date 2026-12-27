import { getSchema, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { AppError } from "./errors";

/** One list for the browser editor, the importer and the server check. */
export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false },
  }),
];

export const DEFAULT_TITLE = "Untitled document";
export const EMPTY_CONTENT: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const MAX_CONTENT_CHARS = 1_000_000;

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const FILE_TOO_LARGE = "The file is too large. The limit is 2 MB.";
const schema = getSchema(extensions);

export function cleanTitle(title: string): string {
  return title.trim().slice(0, 120) || DEFAULT_TITLE;
}

/** The words only, one line for each block. */
export function plainText(content: JSONContent): string {
  const doc = schema.nodeFromJSON(content);
  return doc.textBetween(0, doc.content.size, "\n", "\n");
}

/** Only accepts content the editor itself could have produced. */
export function checkContent(value: unknown): JSONContent {
  if ((JSON.stringify(value) ?? "").length > MAX_CONTENT_CHARS) {
    throw new AppError(413, "This document is too large to save.");
  }
  try {
    const node = schema.nodeFromJSON(value);
    node.check();
    if (node.type.name !== "doc") throw new Error("Not a document");
    return node.toJSON() as JSONContent;
  } catch {
    throw new AppError(400, "The document content isn't valid.");
  }
}
