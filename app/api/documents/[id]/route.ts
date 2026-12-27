import { z } from "zod";
import { documentId, readBody, requireUser, respond } from "@/lib/api";
import { checkContent, cleanTitle } from "@/lib/content";
import { getDb } from "@/lib/db";
import { deleteDocument, getDocument, updateDocument } from "@/lib/documents";

type Context = { params: Promise<{ id: string }> };

const changes = z.object({
  title: z.string(),
  content: z.unknown(),
  version: z.number().int().positive(),
  checkpoint: z.boolean().optional(),
});

export function GET(_request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    return getDocument(await getDb(), user.id, await documentId(params));
  });
}

export function PATCH(request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const body = await readBody(request, changes);
    const version = await updateDocument(await getDb(), user.id, id, {
      title: cleanTitle(body.title),
      content: checkContent(body.content),
      version: body.version,
      checkpoint: body.checkpoint,
    });
    return { version };
  });
}

export function DELETE(_request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    await deleteDocument(await getDb(), user.id, await documentId(params));
  });
}
