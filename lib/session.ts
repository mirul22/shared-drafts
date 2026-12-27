import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { findUser, type User } from "./documents";

const COOKIE = "session";
const WEEK = 60 * 60 * 24 * 7;

function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.VERCEL) throw new Error("SESSION_SECRET is not set.");
  return "local-development-only";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function createToken(userId: string): string {
  const value = `${userId}.${Math.floor(Date.now() / 1000) + WEEK}`;
  return `${value}.${sign(value)}`;
}

function readToken(token: string): string | null {
  const [userId, expires, signature] = token.split(".");
  if (!userId || !expires || !signature) return null;
  const expected = Buffer.from(sign(`${userId}.${expires}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length) return null;
  if (!timingSafeEqual(expected, given)) return null;
  return Number(expires) > Date.now() / 1000 ? userId : null;
}

export async function startSession(userId: string): Promise<void> {
  (await cookies()).set(COOKIE, createToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    maxAge: WEEK,
    path: "/",
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  const userId = token ? readToken(token) : null;
  return userId ? findUser(await getDb(), userId) : null;
}
