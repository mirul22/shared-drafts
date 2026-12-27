import type { Db } from "./db";
import { getDocument, type FullDocument, type Role } from "./documents";
import { AppError } from "./errors";

export type PersonHere = { id: string; name: string; editing: boolean };
export type Comment = {
  id: number;
  author: string;
  quote: string;
  body: string;
  createdAt: Date;
  canResolve: boolean;
};
export type Sync = {
  role: Role;
  /** The document, only if there is a newer version than the caller has. */
  newer: FullDocument | null;
  people: PersonHere[];
  comments: Comment[];
};

/** One call that an open page repeats: I'm here, and what did I miss? */
export async function syncDocument(
  db: Db,
  userId: string,
  id: string,
  version: number,
): Promise<Sync> {
  const doc = await getDocument(db, userId, id);
  await db.query(
    `INSERT INTO presence (document_id, user_id) VALUES ($1, $2)
     ON CONFLICT (document_id, user_id) DO UPDATE SET seen_at = now()`,
    [id, userId],
  );
  // The page checks in every 5 seconds, so 12 allows for one slow request.
  const people = await db.query<PersonHere>(
    `SELECT u.id, u.name, EXISTS (
       SELECT 1 FROM revisions r WHERE r.document_id = $1 AND r.saved_by = u.id
         AND r.saved_at > now() - interval '12 seconds') AS editing
     FROM presence p JOIN users u ON u.id = p.user_id
     WHERE p.document_id = $1 AND p.user_id <> $2
       AND p.seen_at > now() - interval '12 seconds'
     ORDER BY u.name`,
    [id, userId],
  );
  return {
    role: doc.role,
    newer: doc.version > version ? doc : null,
    people,
    comments: await openComments(db, userId, id, doc.role),
  };
}

function openComments(db: Db, userId: string, id: string, role: Role): Promise<Comment[]> {
  return db.query<Comment>(
    `SELECT c.id, u.name AS author, c.quote, c.body, c.created_at AS "createdAt",
       (c.author_id = $2 OR $3::boolean) AS "canResolve"
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.document_id = $1 AND NOT c.resolved ORDER BY c.id`,
    [id, userId, role !== "viewer"],
  );
}

/** Anyone who can read a document can comment on it. */
export async function addComment(
  db: Db,
  userId: string,
  id: string,
  input: { quote: string; body: string },
): Promise<Comment[]> {
  const { role } = await getDocument(db, userId, id);
  await db.query(
    "INSERT INTO comments (document_id, author_id, quote, body) VALUES ($1, $2, $3, $4)",
    [id, userId, input.quote, input.body],
  );
  return openComments(db, userId, id, role);
}

export async function resolveComment(
  db: Db,
  userId: string,
  id: string,
  commentId: number,
): Promise<Comment[]> {
  const { role } = await getDocument(db, userId, id);
  const rows = await db.query(
    `UPDATE comments SET resolved = true
     WHERE id = $1 AND document_id = $2 AND (author_id = $3 OR $4::boolean) RETURNING id`,
    [commentId, id, userId, role !== "viewer"],
  );
  if (!rows[0]) throw new AppError(403, "You can only resolve your own comments.");
  return openComments(db, userId, id, role);
}
