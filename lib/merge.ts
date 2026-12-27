import type { JSONContent } from "@tiptap/core";
import { diff3Merge } from "node-diff3";
import { checkContent } from "./content";

/**
 * Combines two people's edits to the same version of a document.
 *
 * It works on blocks: paragraphs, headings and list items. If only one person
 * changed a block, their version is used. If both added something, both are
 * kept. If both rewrote the same block, it returns null, because choosing
 * would throw away someone's words.
 */
export function mergeContent(
  base: JSONContent,
  mine: JSONContent,
  theirs: JSONContent,
): JSONContent | null {
  // The database doesn't keep the order of keys, so make all three alike first.
  const [b, m, t] = [base, mine, theirs].map((doc) => checkContent(doc).content ?? []);
  const content = mergeBlocks(b, m, t);
  if (!content) return null;
  try {
    return checkContent({ type: "doc", content });
  } catch {
    return null;
  }
}

/** True if both hold the same text and formatting. */
export function sameContent(a: JSONContent, b: JSONContent): boolean {
  return same(checkContent(a), checkContent(b));
}

type Blocks = JSONContent[];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isBlank = (block: JSONContent) => block.type === "paragraph" && !block.content;
const holdsBlocks = (block: JSONContent) =>
  ["bulletList", "orderedList", "listItem", "blockquote"].includes(block.type ?? "");

function mergeBlocks(base: Blocks, mine: Blocks, theirs: Blocks): Blocks | null {
  const text = (blocks: Blocks) => blocks.map((block) => JSON.stringify(block));
  const parse = (blocks: string[]) => blocks.map((block) => JSON.parse(block) as JSONContent);

  const result: Blocks = [];
  for (const part of diff3Merge(text(mine), text(base), text(theirs))) {
    if (part.ok) {
      result.push(...parse(part.ok));
    } else if (part.conflict) {
      const { o, a, b } = part.conflict;
      const settled = settle(parse(o), parse(a), parse(b));
      if (!settled || bringsBack(settled, parse(o), parse(a), parse(b))) return null;
      result.push(...settled);
    }
  }
  return result;
}

/** True if the result holds an old block that one of them removed or rewrote. */
function bringsBack(result: Blocks, base: Blocks, mine: Blocks, theirs: Blocks): boolean {
  const has = (blocks: Blocks, block: JSONContent) => blocks.some((other) => same(other, block));
  return base.some(
    (old) => !isBlank(old) && has(result, old) && !(has(mine, old) && has(theirs, old)),
  );
}

/** A stretch that both people touched. Look closer, one block at a time. */
function settle(base: Blocks, mine: Blocks, theirs: Blocks): Blocks | null {
  const result: Blocks = [];
  // Both added the same thing first, like an empty line. Keep one, so the
  // blocks after it still line up with the version they came from.
  while (
    mine.length > base.length &&
    theirs.length > base.length &&
    same(mine[0], theirs[0]) &&
    !same(mine[0], base[0])
  ) {
    result.push(mine[0]);
    mine = mine.slice(1);
    theirs = theirs.slice(1);
  }
  let i = 0;
  for (; i < base.length && i < mine.length && i < theirs.length; i++) {
    const block = mergeBlock(base[i], mine[i], theirs[i]);
    if (!block) return null;
    result.push(...block);
  }
  const [restBase, restMine, restTheirs] = [base, mine, theirs].map((blocks) => blocks.slice(i));
  if (restBase.length === 0) return [...result, ...restTheirs, ...restMine];
  if (same(restBase, restMine)) return [...result, ...restTheirs];
  if (same(restBase, restTheirs)) return [...result, ...restMine];
  return null;
}

function mergeBlock(base: JSONContent, mine: JSONContent, theirs: JSONContent): Blocks | null {
  if (same(base, mine) || same(mine, theirs)) return [theirs];
  if (same(base, theirs)) return [mine];
  if (isBlank(base)) return [theirs, mine]; // both started writing on an empty line

  const shell = (block: JSONContent) => ({ ...block, content: undefined });
  if (holdsBlocks(base) && same(shell(base), shell(mine)) && same(shell(base), shell(theirs))) {
    const content = mergeBlocks(base.content ?? [], mine.content ?? [], theirs.content ?? []);
    return content && [{ ...base, content }];
  }
  return null;
}
