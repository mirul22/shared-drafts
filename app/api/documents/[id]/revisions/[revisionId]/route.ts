import { documentId, idParam, requireUser, respond } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getRevision } from "@/lib/documents";

type Context = { params: Promise<{ id: string; revisionId: string }> };

export function GET(_request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const revisionId = idParam((await params).revisionId, "This version doesn't exist.");
    return getRevision(await getDb(), user.id, id, revisionId);
  });
}
