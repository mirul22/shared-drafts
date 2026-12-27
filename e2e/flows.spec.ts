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

test("a clash keeps both people's text", async ({ browser }) => {
  const ana = await openAs(browser, "Ana Reyes");
  await newDocument(ana, "Clash");
  await shareWithBen(ana, "Can edit");

  const ben = await openAs(browser, "Ben Carter", new URL(ana.url()).pathname);
  // Keep Ben on the old version, as if his connection were slow.
  await ben.route("**/api/documents/*", (route) =>
    route.request().method() === "GET" ? route.abort() : route.continue(),
  );

  await text(ana).click();
  await ana.keyboard.type("Text from Ana");
  await expect(ana.getByRole("status")).toHaveText("Saving…");
  await saved(ana);

  await text(ben).click();
  await ben.keyboard.type("Text from Ben");
  await expect(ben.getByText("Someone saved a newer version")).toBeVisible();
  await ben.getByRole("button", { name: "Save mine as a copy" }).click();
  await expect(ben.getByLabel("Document title")).toHaveValue("Clash (my copy)");
  await expect(text(ben)).toContainText("Text from Ben");

  await ana.reload();
  await expect(text(ana)).toContainText("Text from Ana");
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
