import type { JSONContent } from "@tiptap/core";
import type { Db } from "./db";
import { AppError } from "./errors";

export type User = { id: string; name: string; email: string };
export type ShareRole = "viewer" | "editor";
export type Role = "owner" | ShareRole;
export type Share = User & { role: ShareRole };

export type DocumentSummary = {
  id: string;
  title: string;
  updatedAt: Date;
  ownerName: string;
  role: Role;
};

export type FullDocument = DocumentSummary & {
  content: JSONContent;
  version: number;
};

const NOT_FOUND = "This document doesn't exist, or you don't have access to it.";

// Every read goes through this join, so a document with no owner or share
// match for the user never leaves the database.
const VISIBLE = `
  FROM documents d
  JOIN users o ON o.id = d.owner_id
  LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = $1
  WHERE (d.owner_id = $1 OR s.user_id IS NOT NULL)`;

const SUMMARY = `d.id, d.title, d.updated_at AS "updatedAt", o.name AS "ownerName",
  CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role`;

export function listUsers(db: Db): Promise<User[]> {
  return db.query<User>("SELECT id, name, email FROM users ORDER BY name");
}

export async function findUser(db: Db, id: string): Promise<User | null> {
  const rows = await db.query<User>(
    "SELECT id, name, email FROM users WHERE id = $1",
    [id],
  );
  return rows[0] ?? null;
}

export function listDocuments(db: Db, userId: string): Promise<DocumentSummary[]> {
  return db.query<DocumentSummary>(
    `SELECT ${SUMMARY} ${VISIBLE} ORDER BY d.updated_at DESC`,
    [userId],
  );
}

export async function getDocument(
  db: Db,
  userId: string,
  id: string,
): Promise<FullDocument> {
  const rows = await db.query<FullDocument>(
    `SELECT ${SUMMARY}, d.content, d.version ${VISIBLE} AND d.id = $2`,
    [userId, id],
  );
  if (!rows[0]) throw new AppError(404, NOT_FOUND);
  return rows[0];
}

async function requireOwner(db: Db, userId: string, id: string): Promise<void> {
  const doc = await getDocument(db, userId, id);
  if (doc.role !== "owner") {
    throw new AppError(403, "Only the owner can do this.");
  }
}

export async function createDocument(
  db: Db,
  userId: string,
  input: { title: string; content: JSONContent },
): Promise<string> {
  const rows = await db.query<{ id: string }>(
    `INSERT INTO documents (owner_id, title, content)
     VALUES ($1, $2, $3::jsonb) RETURNING id`,
    [userId, input.title, JSON.stringify(input.content)],
  );
  return rows[0].id;
}

/**
 * Saves only if the caller has the newest version, so one person can't
 * silently overwrite another. Permission and version are checked inside the
 * UPDATE itself, which leaves no gap between checking and writing.
 */
export async function updateDocument(
  db: Db,
  userId: string,
  id: string,
  input: { title: string; content: JSONContent; version: number },
): Promise<number> {
  const rows = await db.query<{ version: number }>(
    `UPDATE documents d
     SET title = $3, content = $4::jsonb, version = d.version + 1, updated_at = now()
     WHERE d.id = $2 AND d.version = $5
       AND (d.owner_id = $1 OR EXISTS (
         SELECT 1 FROM shares s
         WHERE s.document_id = d.id AND s.user_id = $1 AND s.role = 'editor'))
     RETURNING d.version`,
    [userId, id, input.title, JSON.stringify(input.content), input.version],
  );
  if (rows[0]) return rows[0].version;

  // Nothing was saved. Find out why, so the message is useful.
  const doc = await getDocument(db, userId, id);
  if (doc.role === "viewer") {
    throw new AppError(403, "You can view this document but not edit it.");
  }
  throw new AppError(409, "Someone saved a newer version of this document.");
}

export async function deleteDocument(db: Db, userId: string, id: string): Promise<void> {
  await requireOwner(db, userId, id);
  await db.query("DELETE FROM documents WHERE id = $1 AND owner_id = $2", [id, userId]);
}

export async function listShares(db: Db, userId: string, id: string): Promise<Share[]> {
  await requireOwner(db, userId, id);
  return db.query<Share>(
    `SELECT u.id, u.name, u.email, s.role
     FROM shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = $1 ORDER BY u.name`,
    [id],
  );
}

export async function shareDocument(
  db: Db,
  userId: string,
  id: string,
  input: { email: string; role: ShareRole },
): Promise<void> {
  await requireOwner(db, userId, id);
  const [person] = await db.query<User>(
    "SELECT id, name, email FROM users WHERE email = lower($1)",
    [input.email],
  );
  if (!person) throw new AppError(404, "No account uses that email.");
  if (person.id === userId) throw new AppError(400, "You already own this document.");
  await db.query(
    `INSERT INTO shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [id, person.id, input.role],
  );
}

export async function unshareDocument(
  db: Db,
  userId: string,
  id: string,
  personId: string,
): Promise<void> {
  await requireOwner(db, userId, id);
  await db.query("DELETE FROM shares WHERE document_id = $1 AND user_id = $2", [
    id,
    personId,
  ]);
}
