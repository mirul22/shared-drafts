import { beforeAll, beforeEach, expect, it } from "vitest";
import { addComment, resolveComment, syncDocument } from "@/lib/collaboration";
import { EMPTY_CONTENT } from "@/lib/content";
import { createLocalDb, type Db } from "@/lib/db";
import { createDocument, shareDocument, updateDocument } from "@/lib/documents";

let db: Db;
let id: string;

beforeAll(async () => {
  db = await createLocalDb();
});

beforeEach(async () => {
  id = await createDocument(db, "ana", { title: "Plan", content: EMPTY_CONTENT });
  await shareDocument(db, "ana", id, { email: "ben@example.com", role: "viewer" });
});

it("shows who has the document open, and forgets people who left", async () => {
  await syncDocument(db, "ben", id, 1);
  expect((await syncDocument(db, "ana", id, 1)).people).toEqual([
    { id: "ben", name: "Ben Carter", editing: false },
  ]);
  await db.query("UPDATE presence SET seen_at = now() - interval '1 minute' WHERE user_id = 'ben'");
  expect((await syncDocument(db, "ana", id, 1)).people).toEqual([]);
});

it("sends the document only when there is a newer version", async () => {
  expect((await syncDocument(db, "ben", id, 1)).newer).toBeNull();
  await updateDocument(db, "ana", id, { title: "New", content: EMPTY_CONTENT, version: 1 });
  expect((await syncDocument(db, "ben", id, 1)).newer).toMatchObject({ title: "New", version: 2 });
});

it("lets viewers comment, but only resolve their own", async () => {
  await addComment(db, "ana", id, { quote: "", body: "From Ana" });
  const [ana, ben] = await addComment(db, "ben", id, { quote: "Plan", body: "From Ben" });
  expect([ana.canResolve, ben.canResolve]).toEqual([false, true]);
  await expect(resolveComment(db, "ben", id, ana.id)).rejects.toMatchObject({ status: 403 });
  expect(await resolveComment(db, "ana", id, ben.id)).toMatchObject([{ body: "From Ana" }]);
});

it("is closed to people without access", async () => {
  await expect(syncDocument(db, "chloe", id, 1)).rejects.toMatchObject({ status: 404 });
  await expect(addComment(db, "chloe", id, { quote: "", body: "x" })).rejects.toMatchObject({ status: 404 });
  await expect(resolveComment(db, "chloe", id, 1)).rejects.toMatchObject({ status: 404 });
});
