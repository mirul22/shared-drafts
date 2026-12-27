import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { checkContent, cleanTitle, MAX_FILE_BYTES } from "@/lib/content";
import { importFile } from "@/lib/import-file";

const bytes = (text: string) => new TextEncoder().encode(text);

function docx(body: string): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}

describe("importing a file", () => {
  it("keeps Markdown headings, bold text and lists", async () => {
    const file = await importFile("Launch plan.md", bytes("# Goal\n\nShip **fast**\n\n1. Build\n2. Test"));
    expect(file.title).toBe("Launch plan");
    expect(file.simplified).toBe(false);
    expect(file.content.content?.map((n) => n.type)).toEqual(["heading", "paragraph", "orderedList"]);
    expect(JSON.stringify(file.content)).toContain('"marks":[{"type":"bold"}],"text":"fast"');
  });

  it("keeps plain text line by line, without reading it as HTML", async () => {
    const file = await importFile("notes.TXT", bytes("<b>one</b>\r\n\r\ntwo"));
    expect(file.content.content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "<b>one</b>" }] },
      { type: "paragraph" },
      { type: "paragraph", content: [{ type: "text", text: "two" }] },
    ]);
  });

  it("keeps bold and underline from Word", async () => {
    const file = await importFile(
      "brief.docx",
      await docx(
        `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Bold</w:t></w:r><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>Under</w:t></w:r></w:p>`,
      ),
    );
    const text = JSON.stringify(file.content);
    expect(text).toContain('"type":"bold"');
    expect(text).toContain('"type":"underline"');
  });

  it("drops scripts and unsafe links, and says when tables were simplified", async () => {
    const file = await importFile(
      "bad.md",
      bytes("<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n| a |\n|---|\n| b |"),
    );
    expect(JSON.stringify(file.content)).not.toMatch(/alert|javascript/);
    expect(file.simplified).toBe(true);
  });

  it.each([
    ["photo.png", bytes("x"), 415],
    ["empty.txt", bytes(""), 400],
    ["binary.txt", new Uint8Array([0xff, 0xfe, 0x00]), 400],
    ["fake.docx", bytes("not a zip"), 400],
    ["big.txt", new Uint8Array(MAX_FILE_BYTES + 1), 413],
  ])("rejects %s", async (name, data, status) => {
    await expect(importFile(name, data)).rejects.toMatchObject({ status });
  });
});

describe("checking content before saving", () => {
  it.each([
    null,
    "text",
    { type: "paragraph" },
    { type: "doc", content: [{ type: "script" }] },
    { type: "doc", content: [{ type: "text", text: "no paragraph" }] },
  ])("rejects %j", (value) => {
    expect(() => checkContent(value)).toThrow("isn't valid");
  });

  it("uses a default for a blank title", () => {
    expect(cleanTitle("   ")).toBe("Untitled document");
  });
});
