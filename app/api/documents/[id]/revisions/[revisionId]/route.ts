import { z } from "zod";
import { documentId, requireUser, respond } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getRevision } from "@/lib/documents";
import { AppError } from "@/lib/errors";

type Context = { params: Promise<{ id: string; revisionId: string }> };

export function GET(_request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const revision = z.coerce.number().int().positive().max(2 ** 31 - 1);
    const { data } = revision.safeParse((await params).revisionId);
    if (!data) throw new AppError(404, "This version doesn't exist.");
    return getRevision(await getDb(), user.id, id, data);
  });
}
