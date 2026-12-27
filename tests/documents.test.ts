import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createLocalDb, type Db } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocument,
  getRevision,
  listDocuments,
  listRevisions,
  listShares,
  shareDocument,
  unshareDocument,
  updateDocument,
} from "@/lib/documents";

// These run against a real Postgres engine (PGlite, in memory), not a mock.
const content = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

let db: Db;
let id: string;

beforeAll(async () => {
  db = await createLocalDb();
});

// Every test gets its own document, so they can share one database.
beforeEach(async () => {
  id = await createDocument(db, "ana", { title: "Plan", content: content("one") });
});

const share = (email: string, role: "viewer" | "editor") =>
  shareDocument(db, "ana", id, { email, role });
const save = (user: string, text: string, version: number) =>
  updateDocument(db, user, id, { title: "Plan", content: content(text), version });

describe("access", () => {
  it("hides a document from people it isn't shared with", async () => {
    await expect(getDocument(db, "ben", id)).rejects.toMatchObject({ status: 404 });
    await expect(save("ben", "hacked", 1)).rejects.toMatchObject({ status: 404 });
    expect((await listDocuments(db, "ben")).map((d) => d.id)).not.toContain(id);
  });

  it("lets a viewer read but not save", async () => {
    await share("ben@example.com", "viewer");
    expect(await getDocument(db, "ben", id)).toMatchObject({
      role: "viewer",
      ownerName: "Ana Reyes",
    });
    await expect(save("ben", "changed", 1)).rejects.toMatchObject({ status: 403 });
    expect((await getDocument(db, "ana", id)).content).toEqual(content("one"));
  });

  it("lets an editor save, but not share or delete", async () => {
    await share("BEN@example.com", "editor");
    expect(await save("ben", "two", 1)).toBe(2);
    expect((await getDocument(db, "ana", id)).content).toEqual(content("two"));

    const forbidden = { status: 403 };
    await expect(
      shareDocument(db, "ben", id, { email: "chloe@example.com", role: "editor" }),
    ).rejects.toMatchObject(forbidden);
    await expect(listShares(db, "ben", id)).rejects.toMatchObject(forbidden);
    await expect(unshareDocument(db, "ben", id, "ben")).rejects.toMatchObject(forbidden);
    await expect(deleteDocument(db, "ben", id)).rejects.toMatchObject(forbidden);
  });

  it("applies a role change and a removal straight away", async () => {
    await share("ben@example.com", "editor");
    await share("ben@example.com", "viewer");
    expect(await listShares(db, "ana", id)).toMatchObject([{ id: "ben", role: "viewer" }]);
    await expect(save("ben", "two", 1)).rejects.toMatchObject({ status: 403 });

    await unshareDocument(db, "ana", id, "ben");
    await expect(getDocument(db, "ben", id)).rejects.toMatchObject({ status: 404 });
  });

  it("rejects unknown people and sharing with yourself", async () => {
    await expect(share("nobody@example.com", "viewer")).rejects.toMatchObject({ status: 404 });
    await expect(share("ana@example.com", "viewer")).rejects.toMatchObject({ status: 400 });
  });
});

describe("saving", () => {
  it("refuses to overwrite a newer version", async () => {
    await share("ben@example.com", "editor");
    await save("ana", "from Ana", 1);
    await expect(save("ben", "from Ben", 1)).rejects.toMatchObject({ status: 409 });
    expect(await getDocument(db, "ben", id)).toMatchObject({
      version: 2,
      content: content("from Ana"),
    });
  });

  it("lets only one of two saves at the same moment win", async () => {
    await share("ben@example.com", "editor");
    const results = await Promise.allSettled([save("ana", "a", 1), save("ben", "b", 1)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });
});

describe("history", () => {
  it("keeps one entry for a burst of saves, and a new one for another person", async () => {
    await share("ben@example.com", "editor");
    await save("ana", "two", 1);
    await save("ana", "three", 2);
    expect(await listRevisions(db, "ana", id)).toHaveLength(1);

    await save("ben", "from Ben", 3);
    const [latest] = await listRevisions(db, "ana", id);
    expect(latest.savedBy).toBe("Ben Carter");
    expect(await getRevision(db, "ana", id, latest.id)).toMatchObject({
      content: content("from Ben"),
      previous: { content: content("three") },
    });
  });

  it("starts a new entry after 5 minutes", async () => {
    await db.query("UPDATE revisions SET started_at = now() - interval '6 minutes'");
    await save("ana", "later", 1);
    expect(await listRevisions(db, "ana", id)).toHaveLength(2);
  });

  it("never replaces the version before a restore", async () => {
    await save("ana", "good text", 1);
    await updateDocument(db, "ana", id, {
      title: "Plan",
      content: content("one"),
      version: 2,
      checkpoint: true,
    });
    const [restored] = await listRevisions(db, "ana", id);
    const { previous } = await getRevision(db, "ana", id, restored.id);
    expect(previous?.content).toEqual(content("good text"));
  });

  it("records nothing when a save is refused", async () => {
    await expect(save("ana", "stale", 9)).rejects.toMatchObject({ status: 409 });
    const [only] = await listRevisions(db, "ana", id);
    expect((await getRevision(db, "ana", id, only.id)).content).toEqual(content("one"));
  });

  it("is closed to viewers, and to versions of other documents", async () => {
    await share("ben@example.com", "viewer");
    const [mine] = await listRevisions(db, "ana", id);
    await expect(listRevisions(db, "ben", id)).rejects.toMatchObject({ status: 403 });
    await expect(getRevision(db, "ben", id, mine.id)).rejects.toMatchObject({ status: 403 });

    const other = await createDocument(db, "ana", { title: "Other", content: content("x") });
    await expect(getRevision(db, "ana", other, mine.id)).rejects.toMatchObject({ status: 404 });
  });
});

it("removes shares when the owner deletes a document", async () => {
  await share("ben@example.com", "viewer");
  await deleteDocument(db, "ana", id);
  await expect(getDocument(db, "ana", id)).rejects.toMatchObject({ status: 404 });
  expect(await db.query("SELECT 1 FROM shares WHERE document_id = $1", [id])).toEqual([]);
});
