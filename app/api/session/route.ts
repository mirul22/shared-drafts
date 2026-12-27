import { z } from "zod";
import { readBody, respond } from "@/lib/api";
import { getDb } from "@/lib/db";
import { findUser } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { endSession, startSession } from "@/lib/session";

// Demo sign-in: pick a seeded account, no password. See ARCHITECTURE.md.
export function POST(request: Request) {
  return respond(async () => {
    const { userId } = await readBody(request, z.object({ userId: z.string() }));
    const user = await findUser(await getDb(), userId);
    if (!user) throw new AppError(404, "That demo account doesn't exist.");
    await startSession(user.id);
  });
}

export function DELETE() {
  return respond(endSession);
}
