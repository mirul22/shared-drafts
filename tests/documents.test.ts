import { beforeEach, describe, expect, it } from "vitest";
import { createLocalDb, type Db } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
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

beforeEach(async () => {
  db = await createLocalDb();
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

it("removes shares when the owner deletes a document", async () => {
  await share("ben@example.com", "viewer");
  await deleteDocument(db, "ana", id);
  await expect(getDocument(db, "ana", id)).rejects.toMatchObject({ status: 404 });
  expect(await db.query("SELECT 1 FROM shares WHERE document_id = $1", [id])).toEqual([]);
});
