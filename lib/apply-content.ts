import type { JSONContent } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { diffIndices } from "node-diff3";

const blocks = (doc: Node) => doc.children.map((block) => JSON.stringify(block.toJSON()));
const startOf = (doc: Node, index: number) =>
  doc.children.slice(0, index).reduce((position, block) => position + block.nodeSize, 0);

/**
 * Changes the open document into `content`, touching only the parts that differ.
 * Text in between is left alone, so the cursor stays and undo still works on it.
 */
export function applyContent({ doc, schema, tr }: EditorState, content: JSONContent): Transaction {
  const next = schema.nodeFromJSON(content);
  // From the end, so a change doesn't move the ones still to do.
  for (const { buffer1, buffer2 } of diffIndices(blocks(doc), blocks(next)).reverse()) {
    const from = startOf(doc, buffer1[0]);
    const before = doc.slice(from, startOf(doc, buffer1[0] + buffer1[1])).content;
    const nextFrom = startOf(next, buffer2[0]);
    const after = next.slice(nextFrom, startOf(next, buffer2[0] + buffer2[1])).content;

    const start = before.findDiffStart(after);
    const end = before.findDiffEnd(after);
    if (start === null || !end) continue;
    // Repeated letters can make the two ends overlap. Push them apart again.
    const overlap = Math.max(0, start - Math.min(end.a, end.b));
    const change = next.slice(nextFrom + start, nextFrom + end.b + overlap);
    tr.replace(from + start, from + end.a + overlap, change);
  }
  if (!tr.doc.eq(next)) tr.replaceWith(0, tr.doc.content.size, next.content);
  return tr;
}
