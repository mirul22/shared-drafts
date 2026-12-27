import { z } from "zod";
import { documentId, readBody, requireUser, respond } from "@/lib/api";
import { syncDocument } from "@/lib/collaboration";
import { getDb } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const { version } = await readBody(request, z.object({ version: z.number().int().positive() }));
    return syncDocument(await getDb(), user.id, id, version);
  });
}
