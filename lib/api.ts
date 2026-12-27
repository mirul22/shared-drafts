import { z } from "zod";
import { AppError } from "./errors";
import { currentUser } from "./session";
import type { User } from "./documents";

/** Runs a route and turns any error into a JSON reply with the right status. */
export async function respond(run: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json((await run()) ?? { ok: true });
  } catch (error) {
    if (error instanceof AppError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json(
      { error: "Something went wrong on our side. Please try again." },
      { status: 500 },
    );
  }
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new AppError(401, "Your session ended. Please sign in again.");
  return user;
}

export async function readBody<T>(request: Request, shape: z.ZodType<T>): Promise<T> {
  const body: unknown = await request.json().catch(() => null);
  const result = shape.safeParse(body);
  if (!result.success) {
    throw new AppError(400, result.error.issues[0]?.message ?? "The request isn't valid.");
  }
  return result.data;
}

export async function documentId(params: Promise<{ id: string }>): Promise<string> {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    throw new AppError(404, "This document doesn't exist, or you don't have access to it.");
  }
  return id;
}

/** Reads a whole number id from the address. */
export function idParam(value: string, notFound: string): number {
  const { data } = z.coerce.number().int().positive().max(2 ** 31 - 1).safeParse(value);
  if (!data) throw new AppError(404, notFound);
  return data;
}
