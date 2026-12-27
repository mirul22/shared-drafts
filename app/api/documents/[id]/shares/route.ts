import { z } from "zod";
import { documentId, readBody, requireUser, respond } from "@/lib/api";
import { getDb } from "@/lib/db";
import { listShares, shareDocument, unshareDocument } from "@/lib/documents";

type Context = { params: Promise<{ id: string }> };

const newShare = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  role: z.enum(["viewer", "editor"]),
});

/** Adds a person, or changes the role of someone who already has access. */
export function PUT(request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const body = await readBody(request, newShare);
    const db = await getDb();
    await shareDocument(db, user.id, id, body);
    return { shares: await listShares(db, user.id, id) };
  });
}

export function DELETE(request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const { userId } = await readBody(request, z.object({ userId: z.string() }));
    const db = await getDb();
    await unshareDocument(db, user.id, id, userId);
    return { shares: await listShares(db, user.id, id) };
  });
}
