import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type Page } from "@playwright/test";

async function openAs(browser: Browser, name: string, path = "/"): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(path);
  await page.getByRole("button", { name }).click();
  await expect(page.getByRole("button", { name: `Account: ${name}` })).toBeVisible();
  return page;
}

async function newDocument(page: Page, title: string) {
  await page.getByRole("button", { name: "New document" }).click();
  await page.getByLabel("Document title").fill(title);
  await saved(page);
}

const text = (page: Page) => page.getByLabel("Document text");
const saved = (page: Page) => expect(page.getByRole("status")).toHaveText("Saved");

async function shareWithBen(page: Page, access: "Can edit" | "View only") {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByLabel("Email").fill("ben@example.com");
  await page.getByRole("combobox", { name: "Access", exact: true }).click();
  await page.getByRole("option", { name: access }).click();
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByLabel("Access for Ben Carter")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
}

test("writes, formats and reopens a document", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  await newDocument(ana, "Weekly plan");
  await text(ana).click();
  await ana.getByRole("button", { name: "Bold" }).click();
  await ana.keyboard.type("Important");
  await ana.keyboard.press("Enter");
  await ana.getByRole("button", { name: "Bulleted list" }).click();
  await ana.keyboard.type("First item");
  await expect(ana.getByRole("status")).toHaveText("Saving…");
  await saved(ana);

  await ana.getByRole("link", { name: "Documents" }).click();
  await ana.getByRole("link", { name: "Weekly plan" }).click();
  await expect(text(ana).locator("strong").first()).toHaveText("Important");
  await expect(text(ana).locator("ul li")).toHaveText("First item");
});

test("imports a file through the page, and explains a wrong type", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  const upload = (name: string, body: string) =>
    ana.getByLabel("File to import").setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(body),
    });

  await upload("photo.png", "x");
  await expect(ana.getByText("Only .txt, .md and .docx files can be imported.")).toBeVisible();

  await upload("Launch.md", "# Launch\n\nShip **Friday**");
  await expect(ana.getByLabel("Document title")).toHaveValue("Launch");
  await expect(text(ana).locator("h1")).toHaveText("Launch");
  await expect(text(ana).locator("strong")).toHaveText("Friday");
});

test("a viewer can read a shared document but not change it", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  await newDocument(ana, "Read me");
  await shareWithBen(ana, "View only");

  const ben = await openAs(browser, "Ben Carter");
  await ben.getByRole("link", { name: "Read me" }).click();
  await expect(ben.getByText("View only")).toBeVisible();
  await expect(text(ben)).toHaveAttribute("contenteditable", "false");
  await expect(ben.getByRole("toolbar")).toHaveCount(0);
  await expect(ben.getByRole("button", { name: "Share", exact: true })).toHaveCount(0);

  const path = new URL(ben.url()).pathname;
  const chloe = await openAs(browser, "Chloe Tan");
  await chloe.goto(path);
  await expect(chloe.getByRole("heading", { name: "Document not found" })).toBeVisible();
});

/** Ana and Ben open the same three paragraphs, and Ben misses Ana's next save. */
async function openTogether(browser: Browser, title: string) {
  const ana = await openAs(browser, "Ana Reyes");
  await ana.getByLabel("File to import").setInputFiles({
    name: `${title}.md`,
    mimeType: "text/markdown",
    buffer: Buffer.from("First part\n\nSecond part\n\nThird part"),
  });
  await expect(text(ana)).toContainText("Third part");
  await shareWithBen(ana, "Can edit");

  const ben = await openAs(browser, "Ben Carter", new URL(ana.url()).pathname);
  let behind = true;
  await ben.route("**/sync", (route) => (behind ? route.abort() : route.continue()));
  const catchUp = () => {
    behind = false;
  };
  return { ana, ben, catchUp };
}

async function addTo(page: Page, paragraph: string, words: string) {
  await text(page).getByText(paragraph).click();
  await page.keyboard.press("End");
  await page.keyboard.type(words);
}

test("merges edits to different paragraphs", async ({ browser }) => {
  const { ana, ben, catchUp } = await openTogether(browser, "Merge");
  await addTo(ana, "First part", " by Ana");
  await expect(ana.getByRole("status")).toHaveText("Saving…");
  await saved(ana);

  await addTo(ben, "Second part", " by Ben");
  catchUp();
  await expect(ben.getByText("Both sets of changes were kept")).toBeVisible();
  await expect(text(ben)).toContainText("First part by Ana");
  await ben.keyboard.type("!"); // the cursor didn't move
  await expect(text(ben)).toContainText("Second part by Ben!");
  await saved(ben);
  await expect(text(ana)).toContainText("Second part by Ben!", { timeout: 10_000 });
});

test("a clash in the same paragraph keeps both people's text", async ({ browser }) => {
  const { ana, ben, catchUp } = await openTogether(browser, "Clash");
  await addTo(ana, "First part", " by Ana");
  await expect(ana.getByRole("status")).toHaveText("Saving…");
  await saved(ana);

  await addTo(ben, "First part", " by Ben");
  catchUp();
  await expect(ben.getByText("Someone saved a newer version")).toBeVisible();
  await ben.getByRole("button", { name: "Save mine as a copy" }).click();
  await expect(ben.getByLabel("Document title")).toHaveValue("Clash (my copy)");
  await expect(text(ben)).toContainText("First part by Ben");

  await ana.reload();
  await expect(text(ana)).toContainText("First part by Ana");
});

test("shows what changed and restores an old version", async ({ browser }) => {
  const { ana, ben, catchUp } = await openTogether(browser, "History");
  catchUp();
  await addTo(ben, "Second part", " rewritten");
  await expect(ben.getByRole("status")).toHaveText("Saving…");
  await saved(ben);

  await ben.getByRole("button", { name: "Version history" }).click();
  const panel = ben.getByRole("dialog");
  await expect(panel.locator("ins")).toContainText("rewritten");
  await panel.getByRole("button", { name: /Ana Reyes/ }).click();
  await panel.getByRole("button", { name: "Restore this version" }).click();
  await expect(text(ben)).not.toContainText("rewritten");
  await saved(ben);
  await expect(text(ana)).not.toContainText("rewritten");

  await ben.getByRole("button", { name: "Version history" }).click();
  await expect(panel.locator("del")).toContainText("rewritten"); // nothing was lost
});

test("shows another person's edits without a reload", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  await newDocument(ana, "Together");
  await shareWithBen(ana, "Can edit");
  const ben = await openAs(browser, "Ben Carter", new URL(ana.url()).pathname);

  await text(ana).click();
  await ana.keyboard.type("Hello from Ana");
  await expect(text(ben)).toContainText("Hello from Ana", { timeout: 10_000 });

  // Ben now has the newest version, so his edit saves without a clash.
  await text(ben).click();
  await ben.keyboard.press("Control+End");
  await ben.keyboard.type(" and Ben");
  await expect(text(ana)).toContainText("Hello from Ana and Ben", { timeout: 10_000 });
});

test("shows who is here, and shares comments", async ({ browser }) => {
  const { ana, ben, catchUp } = await openTogether(browser, "Talk");
  catchUp();
  await expect(ana.getByLabel(/Ben Carter is here/)).toBeVisible({ timeout: 10_000 });

  await text(ben).getByText("Second part").selectText();
  await ben.getByRole("button", { name: "Comments (0)" }).click();
  await ben.getByLabel("Add a comment").fill("Is this final?");
  await ben.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(ben.getByRole("listitem").getByText("Is this final?")).toBeVisible();

  await ana.getByRole("button", { name: "Comments (1)" }).click({ timeout: 10_000 });
  await expect(ana.getByRole("blockquote")).toHaveText("Second part");
  await ana.getByRole("button", { name: "Resolve comment by Ben Carter" }).click();
  await expect(ana.getByText("No comments yet.")).toBeVisible();
});

test("downloads a document as Markdown that can be imported again", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  const markdown = "# Plan\n\nShip **Friday**\n\n- one\n- two";
  await ana.getByLabel("File to import").setInputFiles({
    name: "Plan.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(markdown),
  });
  await expect(text(ana)).toContainText("Friday");
  await ana.getByRole("button", { name: "Download" }).click();
  const download = ana.waitForEvent("download");
  await ana.getByRole("menuitem", { name: "Markdown" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Plan.md");
  expect((await readFile(await file.path(), "utf8")).trim()).toBe(markdown);
});

test("a save whose answer is lost isn't treated as another person", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  await ana.getByRole("button", { name: "New document" }).click();
  await text(ana).click();
  let lost = false;
  await ana.route("**/api/documents/*", async (route) => {
    if (lost || route.request().method() !== "PATCH") return route.continue();
    lost = true;
    await route.fetch(); // the server saves it
    await route.abort(); // but the page never hears back
  });
  await ana.keyboard.type("Hello");
  await expect(ana.getByRole("status")).toContainText("Not saved");
  await ana.keyboard.type(" world");
  await saved(ana);
  await expect(ana.getByText("Someone")).toHaveCount(0);
  await ana.reload();
  await expect(text(ana)).toHaveText("Hello world");
});

test("keeps typing safe while the connection is down", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  await newDocument(ana, "Offline");
  await ana.context().setOffline(true);
  await text(ana).click();
  await ana.keyboard.type("Written offline");
  await expect(ana.getByRole("status")).toContainText("Not saved");

  await ana.context().setOffline(false);
  await ana.getByRole("button", { name: "Try again" }).click();
  await saved(ana);
  await ana.reload();
  await expect(text(ana)).toContainText("Written offline");
});
