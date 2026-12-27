import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { marked } from "marked";
import {
  checkContent,
  cleanTitle,
  extensions,
  FILE_TOO_LARGE,
  MAX_FILE_BYTES,
} from "./content";
import { AppError } from "./errors";


export type ImportedFile = {
  title: string;
  content: JSONContent;
  /** True when the file had images or tables, which the editor can't hold. */
  simplified: boolean;
};

function readText(bytes: Uint8Array): string {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!text.includes("\0")) return text;
  } catch {
    // handled below
  }
  throw new AppError(400, "This doesn't look like a text file. Save it as UTF-8 and try again.");
}

function textToContent(text: string): JSONContent {
  return {
    type: "doc",
    content: text.split(/\r\n|\r|\n/).map((line) =>
      line
        ? { type: "paragraph", content: [{ type: "text", text: line }] }
        : { type: "paragraph" },
    ),
  };
}

async function docxToHtml(bytes: Uint8Array): Promise<string> {
  try {
    const result = await mammoth.convertToHtml(
      { buffer: Buffer.from(bytes) },
      { styleMap: ["u => u"] }, // mammoth drops underline unless told not to
    );
    return result.value;
  } catch {
    throw new AppError(400, "This .docx file couldn't be read. It may be damaged.");
  }
}

export async function importFile(name: string, bytes: Uint8Array): Promise<ImportedFile> {
  if (bytes.length > MAX_FILE_BYTES) {
    throw new AppError(413, FILE_TOO_LARGE);
  }
  const extension = name.toLowerCase().match(/\.(txt|md|docx)$/)?.[1];
  if (!extension) {
    throw new AppError(415, "Only .txt, .md and .docx files can be imported.");
  }
  if (bytes.length === 0) throw new AppError(400, "The file is empty.");

  const title = cleanTitle(name.replace(/\.[^.]+$/, ""));
  if (extension === "txt") {
    return { title, content: checkContent(textToContent(readText(bytes))), simplified: false };
  }

  const html =
    extension === "md"
      ? await marked.parse(readText(bytes))
      : await docxToHtml(bytes);
  // generateJSON keeps only what the editor schema knows, so scripts and
  // unknown tags in an uploaded file never reach the database.
  return {
    title,
    content: checkContent(generateJSON(html, extensions)),
    simplified: /<(img|table)\b/i.test(html),
  };
}
