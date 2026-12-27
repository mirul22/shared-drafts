import { getSchema, type JSONContent } from "@tiptap/core";
import { history, undo } from "@tiptap/pm/history";
import { EditorState } from "@tiptap/pm/state";
import { expect, it } from "vitest";
import { applyContent } from "@/lib/apply-content";
import { extensions } from "@/lib/content";

const doc = (...lines: string[]): JSONContent => ({
  type: "doc",
  content: lines.map((text) => ({
    type: "paragraph",
    ...(text && { content: [{ type: "text", text }] }),
  })),
});
const schema = getSchema(extensions);
const open = (...lines: string[]) =>
  EditorState.create({ doc: schema.nodeFromJSON(doc(...lines)), plugins: [history()] });
const lines = (state: EditorState) => state.doc.children.map((block) => block.textContent);

it("can still undo your typing after others changed the text above and below it", () => {
  let state = open("above", "mine", "below");
  state = state.apply(state.tr.insertText("!", 12)); // after "mine"
  expect(lines(state)).toEqual(["above", "mine!", "below"]);

  const others = applyContent(state, doc("ABOVE", "mine!", "below, longer"));
  state = state.apply(others.setMeta("addToHistory", false));
  undo(state, (tr) => (state = state.apply(tr)));
  expect(lines(state)).toEqual(["ABOVE", "mine", "below, longer"]);
});

it("always ends with exactly the new text", () => {
  const versions = [[""], ["a"], ["aa", "a"], ["b", "", "aa"], ["a", "aaa", "", "b"], ["aab", "b"]];
  for (const from of versions) {
    for (const to of versions) {
      const state = open(...from);
      expect(lines(state.apply(applyContent(state, doc(...to))))).toEqual(to);
    }
  }
});
