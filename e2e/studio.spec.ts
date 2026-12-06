import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { createSampleResume } from "../src/lib/resume/sample";

const doc = (page: Page) => page.getByRole("textbox", { name: "Resume document editor" });
const field = (page: Page, key: string) => doc(page).locator(`[data-field-key="${key}"]`);
async function openStudio(page: Page) {
  await page.goto("./");
  await expect(doc(page)).toBeVisible();
}
async function selectText(page: Page, key: string) {
  const part = field(page, key).locator("p").first();
  await part.click();
  await part.selectText();
}
async function importJson(page: Page, value: unknown) {
  await page.locator('input[type="file"]').setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(value)) });
}

test("edits in place, formats text, switches templates and saves immediately", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openStudio(page);
  await expect(field(page, "personal/fullName")).toHaveText("Maya Chen");
  await selectText(page, "summary");
  await page.keyboard.insertText("Accessibility and platform engineering with React.");
  await expect(field(page, "summary")).toHaveText("Accessibility and platform engineering with React.");
  await selectText(page, "summary");
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(field(page, "summary").locator("strong")).toHaveText("Accessibility and platform engineering with React.");
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await page.getByRole("button", { name: "Underline", exact: true }).click();
  await page.getByRole("button", { name: "Strikethrough", exact: true }).click();
  await page.getByLabel("Font size", { exact: true }).selectOption("14pt");
  await page.getByRole("button", { name: "Text color", exact: true }).click();
  await page.getByRole("button", { name: "Teal text", exact: true }).click();
  await page.getByRole("button", { name: "Text alignment", exact: true }).click();
  await page.getByRole("button", { name: "Align center", exact: true }).click();
  await expect(field(page, "summary").locator("p")).toHaveCSS("text-align", "center");
  await page.getByRole("button", { name: "Spacing and more formatting" }).click();
  await page.getByLabel("Line spacing", { exact: true }).selectOption("1.75");
  await page.getByLabel("Paragraph spacing", { exact: true }).selectOption("8pt");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Modern template, Modern", exact: true }).click();
  await expect(page.locator(".editable-page .resume-template-modern")).toBeVisible();
  await expect(field(page, "summary").locator("strong em, em strong")).toHaveCount(1);
  await page.getByLabel("Page size").selectOption("a4");
  await page.reload();
  await expect(field(page, "summary").locator("strong")).toHaveText("Accessibility and platform engineering with React.");
  await expect(field(page, "summary").locator("p")).toHaveCSS("text-align", "center");
  await expect(field(page, "summary").locator("p > span, p span[style]").first()).toHaveAttribute("style", /14pt/);
  await expect(field(page, "summary").locator("p")).toHaveAttribute("style", /line-height: 1.75/);
  await expect(field(page, "summary").locator("p")).toHaveAttribute("style", /margin-bottom: 8pt/);
  await expect(field(page, "summary").locator("u s, s u")).toHaveCount(1);
  await expect(field(page, "summary").locator("p span[style]")).toHaveCSS("color", "rgb(8, 121, 108)");
  await expect(page.getByLabel("Page size")).toHaveValue("a4");
  await expect(page.getByRole("button", { name: "Modern template, Modern", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("manages custom sections, undo/redo, and experience entries", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Add section", exact: true }).click();
  const add = page.getByRole("dialog", { name: "Add a section" });
  await add.getByLabel("Section heading").fill("Publications");
  await add.getByRole("button", { name: "Add section", exact: true }).click();
  let custom = doc(page).locator('section[data-group-key^="custom/"]');
  await expect(custom).toBeVisible();
  await custom.locator('[data-field="body"] li p').click();
  await page.keyboard.insertText("Peer-reviewed engineering paper");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("Conference presentation");
  await expect(custom.locator("li")).toHaveCount(2);
  await page.getByRole("button", { name: "Numbered list", exact: true }).click();
  await expect(custom.locator("ol")).toHaveCount(1);
  await page.getByRole("button", { name: "Actions for Publications" }).click();
  await page.getByRole("button", { name: "Rename section", exact: true }).click();
  await page.getByLabel("Section heading").fill("Selected Publications");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(custom.locator('[data-field="heading"]')).toHaveText("Selected Publications");
  await page.getByRole("button", { name: "Actions for Selected Publications", exact: true }).click();
  await page.getByRole("button", { name: "Move up", exact: true }).click();
  await expect(doc(page).locator('section:not([hidden])').nth(6)).toHaveAttribute("data-group-key", /^custom\//);
  await page.getByRole("button", { name: /Undo \(Ctrl/ }).click();
  await expect(doc(page).locator('section:not([hidden])').last()).toHaveAttribute("data-group-key", /^custom\//);
  await page.getByRole("button", { name: /Redo \(Ctrl/ }).click();
  await expect(doc(page).locator('section:not([hidden])').nth(6)).toHaveAttribute("data-group-key", /^custom\//);
  await page.getByRole("button", { name: "Actions for Selected Publications" }).click();
  await page.getByRole("button", { name: "Remove from resume" }).click();
  await expect(custom).toBeHidden();
  await page.getByRole("button", { name: "Add section", exact: true }).click();
  await add.getByRole("button", { name: "Add section", exact: true }).click();
  await expect(custom).toContainText("Conference presentation");
  await page.getByRole("button", { name: "Actions for Work Experience" }).click();
  await page.getByRole("button", { name: "Manage entries" }).click();
  await page.getByRole("button", { name: "Add role", exact: true }).click();
  await page.keyboard.insertText("Engineering Manager");
  const roles = doc(page).locator('[data-group-key="experience"] [data-field=entry-title]');
  await expect(roles.last()).toHaveText("Engineering Manager");
  await expect(roles).toHaveCount(3);
  await page.getByRole("button", { name: "Actions for Work Experience" }).click();
  await page.getByRole("button", { name: "Manage entries" }).click();
  await page.getByRole("button", { name: "Remove Engineering Manager" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(roles).toHaveCount(2);
});

test("keeps ATS/optimization and JSON/text backup workflows synchronized", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /ATS Analysis/ }).click();
  await expect(page.getByText("Keyword coverage", { exact: true })).toBeVisible();
  await page.getByLabel("Target job description").fill("Platform Engineer\nRequirements\n- React and TypeScript\n- SQL and Kubernetes");
  await expect(page.locator(".keyword-list").getByText(/kubernetes/i)).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Optimize Resume", exact: true }).click();
  await page.getByRole("button", { name: "Apply all changes" }).click();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(field(page, "summary")).toContainText("Contributed to design systems");
  await page.getByRole("button", { name: "More export options" }).click();
  const jsonEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON", exact: true }).click();
  const json = await jsonEvent;
  const backup = JSON.parse(await readFile(await json.path(), "utf-8"));
  expect(backup.document.blocks.summary.content.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "More export options" }).click();
  const textEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download plain text", exact: true }).click();
  const txt = await textEvent;
  expect(await readFile(await txt.path(), "utf-8")).toContain("Contributed to design systems");
  await importJson(page, { ...backup, name: "Imported version" });
  await expect(page.getByRole("button", { name: "Manage resumes" })).toContainText("Imported version");
  await expect(field(page, "summary")).toContainText("Contributed to design systems");
});

test("preserves pasted styling and links, while archived content stays off the clipboard", async ({ page }) => {
  await openStudio(page);
  const original = createSampleResume();
  await importJson(page, {
    ...original, name: "Clipboard check", custom: [{ id: "private", title: "Archived", items: ["Private archived note"] }],
    document: { outline: original.sectionOrder.filter((key) => key !== "custom") },
  });
  await expect(page.getByRole("button", { name: "Manage resumes" })).toContainText("Clipboard check");
  await selectText(page, "summary");
  await doc(page).evaluate((editor) => {
    const data = new DataTransfer();
    data.setData("text/html", '<p><span style="font-family: Arial; font-size: 16px; color: #21435d"><b>Accessible portfolio</b></span></p>');
    editor.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(field(page, "summary").locator("strong")).toHaveText("Accessible portfolio");
  await selectText(page, "summary");
  await page.getByRole("button", { name: "Insert or edit link", exact: true }).click();
  await page.getByLabel("Link address").fill("https://example.com/portfolio");
  await page.getByRole("button", { name: "Save link", exact: true }).click();
  await expect(field(page, "summary").locator("a")).toHaveAttribute("href", "https://example.com/portfolio");
  await page.reload();
  await expect(field(page, "summary").locator("a")).toHaveAttribute("href", "https://example.com/portfolio");
  const styled = field(page, "summary").locator("span[style]");
  await expect(styled).toHaveCSS("font-family", "Arial");
  await expect(styled).toHaveCSS("font-size", "16px");
  await field(page, "summary").locator("p").click();
  await page.keyboard.press("Control+a");
  const copied = await doc(page).evaluate((editor) => {
    const data = new DataTransfer();
    editor.dispatchEvent(new ClipboardEvent("copy", { clipboardData: data, bubbles: true, cancelable: true }));
    return data.getData("text/plain");
  });
  expect(copied).toContain("Accessible portfolio");
  expect(copied).not.toContain("Private archived note");
  await page.keyboard.press("Delete");
  await expect(field(page, "summary")).toHaveText("");
  await expect(doc(page).locator('[data-group-key="custom/private"]')).toContainText("Private archived note");
  await expect(doc(page).locator('[data-group-key="experience"]')).toBeVisible();
  await page.getByRole("button", { name: /Undo \(Ctrl/ }).click();
  await expect(field(page, "summary")).toContainText("Accessible portfolio");
});

test("does not silently overwrite a newer draft in another tab", async ({ page, context }) => {
  await openStudio(page);
  await selectText(page, "summary");
  await page.keyboard.insertText("First saved version");
  const other = await context.newPage();
  await openStudio(other);
  await expect(field(other, "summary")).toHaveText("First saved version");
  await selectText(page, "summary");
  await page.keyboard.insertText("Newest saved version");
  await expect(other.getByText("Another tab changed your workspace.", { exact: false })).toBeVisible();
  await selectText(other, "summary");
  await other.keyboard.insertText("Conflicting draft");
  await expect(field(other, "summary")).toHaveText("Conflicting draft");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("resumeforge:v1")!).resumes[0].summary);
  expect(stored).toBe("Newest saved version");
});

test("paginates large paragraphs and ordered lists and prints matching A4 sheets", async ({ page }, info) => {
  await openStudio(page);
  const sample = createSampleResume();
  const lines = Array.from({ length: 95 }, (_, i) => `Item ${String(i + 1).padStart(2, "0")} preserves the original wording and detail on every printed page.`);
  const long = Array.from({ length: 420 }, (_, i) => `paragraph-${String(i + 1).padStart(3, "0")} retains marked text.`).join(" ");
  await importJson(page, { ...sample, name: "Long resume", summary: long, achievements: lines, certifications: Array.from({ length: 60 }, (_, i) => ({ id: `cert-${i}`, name: `Certification sample ${i + 1}`, issuer: "Example Institute", date: "2022-01" })), document: { pageSize: "a4", blocks: { achievements: { type: "doc", content: [{ type: "orderedList", attrs: { start: 6 }, content: lines.map((text) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }] })) }] } } } });
  await expect(page.getByRole("button", { name: "Manage resumes" })).toContainText("Long resume");
  await page.getByRole("button", { name: "Print preview", exact: true }).click();
  const sheets = page.locator(".page-stack > article");
  await expect.poll(() => sheets.count()).toBeGreaterThan(3);
  const pages = await sheets.count();
  expect(pages).toBeLessThan(15);
  const resumeText = (await sheets.allTextContents()).join(" ").replace(/\s+/g, " ");
  expect(resumeText.match(/paragraph-\d{3}/g)).toHaveLength(420);
  expect(resumeText.match(/Item \d{2}/g)).toHaveLength(95);
  expect(await sheets.locator("ol").count()).toBeGreaterThan(1);
  const blocks = await sheets.evaluateAll((articles) => articles.map((article) => article.querySelector(".resume-content")!.getBoundingClientRect().bottom - article.getBoundingClientRect().bottom));
  expect(blocks.every((overflow) => overflow < 0)).toBeTruthy();
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true, path: info.outputPath("A4-resume.pdf") })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages);
  const extracted = spawnSync("pdftotext", ["-raw", info.outputPath("A4-resume.pdf"), "-"], { encoding: "utf8" });
  if (extracted.status === 0) {
    expect(extracted.stdout.match(/paragraph-\s*\d{3}/g)).toHaveLength(420);
    expect(extracted.stdout.match(/Item\s*\d{2}/g)).toHaveLength(95);
  }
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 59[0-9](?:\.\d+)? 84[0-9](?:\.\d+)?\]/);
  await page.getByLabel("Page size").selectOption("letter");
  await expect.poll(() => page.locator("#resume-print-rules").textContent()).toMatch(/size: letter/);
  const letter = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(letter).toMatch(/\/MediaBox\s*\[0 0 612 792\]/);
});

test("supports editing and both drawers on a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStudio(page);
  await expect(page.locator(".editable-page")).toHaveAttribute("data-flow", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "Open section outline" }).click();
  await expect(page.getByRole("navigation", { name: "Document sections" })).toBeVisible();
  await page.getByRole("button", { name: "Professional Summary", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Document sections" })).toBeHidden();
  await selectText(page, "summary");
  await page.keyboard.insertText("Mobile editing remains readable.");
  await page.getByRole("button", { name: "Open template library" }).click();
  await page.getByRole("button", { name: "All template categories" }).click();
  await page.getByRole("button", { name: "Academic", exact: true }).click();
  await page.getByRole("button", { name: "Scholar template, Academic", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Template library" })).toBeHidden();
  await expect(field(page, "summary")).toHaveText("Mobile editing remains readable.");
  await page.getByRole("button", { name: "Print preview", exact: true }).click();
  await expect(page.getByRole("article", { name: "Page 1", exact: true })).toBeVisible();
});

test("optionally transfers an encrypted copy without exposing resume text to the server", async ({ page }) => {
  test.skip(!process.env.PW_TRANSFER, "Only the managed Next.js deployment has the optional transfer API.");
  await openStudio(page);
  await page.getByRole("button", { name: "Import & Backup", exact: true }).click();
  const post = page.waitForRequest((request) => request.url().endsWith("/api/transfer") && request.method() === "POST");
  await page.getByRole("button", { name: "Create transfer code", exact: true }).click();
  const payload = (await post).postDataBuffer()!;
  expect(payload.includes(Buffer.from("Maya Chen"))).toBe(false);
  const generated = page.getByLabel("Your transfer code");
  await expect(generated).toHaveValue(/^[a-f0-9]{32}\.[a-zA-Z0-9_-]{43}$/);
  await page.getByLabel("Paste transfer code").fill(await generated.inputValue());
  await page.getByRole("button", { name: "Import copy", exact: true }).click();
  await expect(page.getByText("Resume restored as a new version.", { exact: true })).toBeVisible();
  await expect(field(page, "personal/fullName")).toHaveText("Maya Chen");
});
