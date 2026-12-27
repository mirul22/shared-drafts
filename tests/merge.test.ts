import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { mergeContent } from "@/lib/merge";

const p = (text = ""): JSONContent =>
  text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" };
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const list = (...items: string[]): JSONContent => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [p(item)] })),
});

const texts = (node: JSONContent | null): string[] | null =>
  node && (node.text ? [node.text] : (node.content ?? []).flatMap((child) => texts(child) ?? []));

describe("merging two people's edits", () => {
  it("keeps both when they change different paragraphs, even next to each other", () => {
    const merged = mergeContent(
      doc(p("one"), p("two"), p("three")),
      doc(p("ONE"), p("two"), p("three")),
      doc(p("one"), p("TWO"), p("three"), p("four")),
    );
    expect(texts(merged)).toEqual(["ONE", "TWO", "three", "four"]);
  });

  it("keeps both when they add text in the same place", () => {
    expect(texts(mergeContent(doc(p()), doc(p("mine")), doc(p("theirs"))))).toEqual([
      "theirs",
      "mine",
    ]);
  });

  it("merges different items of the same list", () => {
    const merged = mergeContent(
      doc(list("a", "b")),
      doc(list("a", "B")),
      doc(list("A", "b", "c")),
    );
    expect(texts(merged)).toEqual(["A", "B", "c"]);
    expect(merged?.content).toHaveLength(1);
  });

  it("keeps a deletion when the other person changed something further away", () => {
    const merged = mergeContent(
      doc(p("one"), p("two"), p("three"), p("four")),
      doc(p("one"), p("three"), p("four")),
      doc(p("one"), p("two"), p("three"), p("FOUR")),
    );
    expect(texts(merged)).toEqual(["one", "three", "FOUR"]);
  });

  it("asks the person when both rewrote the same paragraph", () => {
    expect(mergeContent(doc(p("one")), doc(p("mine")), doc(p("theirs")))).toBeNull();
  });

  it("asks the person when one deleted what the other rewrote", () => {
    expect(mergeContent(doc(p("one"), p("two")), doc(p("two")), doc(p("ONE"), p("two")))).toBeNull();
  });

  it("ignores the order of keys, which the database changes", () => {
    const base = doc({ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Hi" }] });
    const fromDatabase = doc({ attrs: { level: 1 }, content: [{ text: "Hi", type: "text" }], type: "heading" });
    expect(texts(mergeContent(base, doc(...base.content!, p("new")), fromDatabase))).toEqual(["Hi", "new"]);
  });

  it("doesn't bring back a line that one person changed", () => {
    const merged = mergeContent(
      doc(p("intro"), p(), p("plan")),
      doc(p("intro"), p(), p(), p("plan")),
      doc(p("intro"), p(), p(), p("plan B")),
    );
    expect(texts(merged)).toEqual(["intro", "plan B"]);
  });

  it("never drops new words, or brings back old ones, over 2,000 random pairs of edits", () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % max;
    };
    const edit = (words: string[], who: string) => {
      const next = [...words];
      for (let n = 0; n <= random(3); n++) {
        const at = random(next.length + 1);
        const word = random(4) === 0 ? "" : `${who}${n}`; // sometimes an empty line
        [() => next.splice(at, 1, word), () => next.splice(at, 0, word), () => next.splice(at, 1)][random(3)]();
      }
      return next;
    };

    let merges = 0;
    for (let round = 0; round < 2000; round++) {
      const base = Array.from({ length: 1 + random(6) }, (_, i) => `base${i}`);
      const mine = edit(base, "mine");
      const theirs = edit(base, "theirs");
      const make = (words: string[]) => doc(...(words.length ? words.map((w) => p(w)) : [p()]));
      const merged = texts(mergeContent(make(base), make(mine), make(theirs)));
      if (!merged) continue;
      merges++;
      const added = [...mine, ...theirs].filter((word) => word && !word.startsWith("base"));
      expect(merged, JSON.stringify({ base, mine, theirs })).toEqual(expect.arrayContaining(added));
      const gone = base.filter((word) => !mine.includes(word) || !theirs.includes(word));
      expect(merged.filter((word) => gone.includes(word))).toEqual([]);
      expect(new Set(merged).size, "nothing is doubled").toBe(merged.length);
    }
    expect(merges).toBeGreaterThan(500);
  });
});
