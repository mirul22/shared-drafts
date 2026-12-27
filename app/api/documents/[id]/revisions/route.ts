import { documentId, requireUser, respond } from "@/lib/api";
import { getDb } from "@/lib/db";
import { listRevisions } from "@/lib/documents";

type Context = { params: Promise<{ id: string }> };

export function GET(_request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    return { revisions: await listRevisions(await getDb(), user.id, await documentId(params)) };
  });
}
