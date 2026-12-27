import { z } from "zod";
import { readBody, requireUser, respond } from "@/lib/api";
import { checkContent, cleanTitle, EMPTY_CONTENT } from "@/lib/content";
import { getDb } from "@/lib/db";
import { createDocument } from "@/lib/documents";

const newDocument = z.object({
  title: z.string().default(""),
  content: z.unknown().optional(),
});

export function POST(request: Request) {
  return respond(async () => {
    const user = await requireUser();
    const body = await readBody(request, newDocument);
    const id = await createDocument(await getDb(), user.id, {
      title: cleanTitle(body.title),
      content: checkContent(body.content ?? EMPTY_CONTENT),
    });
    return { id };
  });
}
