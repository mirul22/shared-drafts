import { z } from "zod";
import { documentId, readBody, requireUser, respond } from "@/lib/api";
import { addComment } from "@/lib/collaboration";
import { getDb } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

const newComment = z.object({
  quote: z.string().trim().max(300),
  body: z.string().trim().min(1, "Write a comment first.").max(2000, "Keep it under 2,000 letters."),
});

export function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const user = await requireUser();
    const id = await documentId(params);
    const body = await readBody(request, newComment);
    return { comments: await addComment(await getDb(), user.id, id, body) };
  });
}
