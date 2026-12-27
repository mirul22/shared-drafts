import { documentId, idParam, requireUser, respond } from "@/lib/api";
import { resolveComment } from "@/lib/collaboration";
import { getDb } from "@/lib/db";

type Context = { params: Promise<{ id: string; commentId: string }> };

/** Resolves a comment. It leaves the list but stays in the database. */
export function DELETE(_request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const commentId = idParam((await params).commentId, "This comment doesn't exist.");
    return { comments: await resolveComment(await getDb(), user.id, id, commentId) };
  });
}
