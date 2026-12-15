import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import path from "node:path";

const { fixture, pack } = require("../studio/test/batchFixture.cjs");
const { createServer: studioApi } = require("../studio/server/index");
const { createLocalAI } = require("../studio/server/ai/service");

async function withStudio(page: Page, run: () => Promise<void>, ai?: unknown) {
  const workspace = fixture();
  const output = path.join(workspace.root, "ui");
  const api = studioApi(workspace.root, { ai }).listeners("request")[0];
  const server = createServer((req, res) => {
    if (req.url?.startsWith("/api/")) return api(req, res);
    const name = req.url === "/" ? "/index.html" : req.url ?? "";
    if (name !== "/index.html" && !/^\/assets\/[\w.-]+$/.test(name)) {
      res.writeHead(404).end(); return;
    }
    const type = name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css" : "text/html";
    res.writeHead(200, { "Content-Type": type });
    res.end(fs.readFileSync(path.join(output, name)));
  });
  try {
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    // Compile with this fixture's same-origin API. Production and personal local storage stay outside the fixture.
    execFileSync(process.execPath, ["../client/node_modules/vite/bin/vite.js", "build", "--outDir", output], {
      cwd: path.resolve(__dirname, "../studio"), env: { ...process.env, STUDIO_API_PORT: String(port),
        STUDIO_UI_PORT: String(port === 43202 ? 43203 : 43202) }, stdio: "pipe",
    });
    await page.goto("http://127.0.0.1:" + port);
    await run();
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    workspace.close();
  }
}

test("local model diagnostics are opt-in and independent of the question queue", async ({ page }) => {
  const GiB = 1024 ** 3;
  const calls: string[] = [];
  let online = false;
  const ai = createLocalAI({
    name: "Fixture",
    async discover() {
      calls.push("discover");
      if (!online) throw Error("private diagnostic detail");
      return { version: "1.0", models: [2, 4, 8].map(n => ({
        id: "example:" + n + "b", completion: true, local: true, bytes: n * GiB / 2, parameters: n * 1e9,
      })) };
    },
    async generate({ model }: { model: string }) {
      calls.push(model);
      return '{"first":"lime","last":"pear"}';
    },
  }, { memory: { totalmem: () => 16 * GiB, freemem: () => 6 * GiB } });
  await withStudio(page, async () => {
    await page.getByRole("button", { name: /Batch review/ }).click();
    await page.getByText("Local AI · Runtime check").click();
    const check = page.getByRole("button", { name: "Check local models" });
    const run = page.getByRole("button", { name: "Test inference" });
    await expect(run).toBeDisabled();
    expect(calls).toEqual([]);
    await check.click();
    await expect(page.getByText(/Local AI is unavailable/)).toBeVisible();
    await expect(page.getByLabel("Choose or drop JSON files")).toBeEnabled();
    online = true;
    await check.click();
    const model = page.getByLabel("Local model", { exact: true });
    await expect(model.locator("option:checked")).toHaveText("Automatic · example:4b");
    await expect(model.locator('option[value="example:8b"]')).toBeDisabled();
    await run.click();
    await expect(page.getByText(/example:4b returned the expected JSON/)).toBeVisible();
    await model.selectOption("example:2b");
    await run.click();
    await expect(page.getByText(/example:2b returned the expected JSON/)).toBeVisible();
    expect(calls.filter(value => value !== "discover")).toEqual(["example:4b", "example:2b"]);
  }, ai);
});

test("offline proofreading resumes after a model failure and keeps correction decisions separate from approval", async ({ page }) => {
  const GiB = 1024 ** 3;
  let online = false, calls = 0;
  const ai = createLocalAI({
    name: "LocalFixture",
    async discover() {
      if (!online) throw Error("runtime down");
      return { version: "1", models: [{ id: "proof:3b", completion: true, local: true, bytes: GiB, parameters: 3e9 }] };
    },
    async generate({ prompt }: { prompt: string }) {
      calls++;
      if (!prompt.includes("plannet")) return JSON.stringify({ issues: [
        { field: "text", category: "none", original: "Question", replacement: "Question", explanation: "No issues." },
      ] });
      return JSON.stringify({ issues: [
        { field: "text", original: "plannet", replacement: "planet", category: "spelling", explanation: "Missing t." },
        { field: "text", original: "!!", replacement: ".", category: "punctuation", explanation: "End with one period." },
      ] });
    },
  }, { memory: { totalmem: () => 16 * GiB, freemem: () => 6 * GiB } });
  const remote: string[] = [];
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    remote.push(url.hostname);
    return route.abort();
  });
  await withStudio(page, async () => {
    const open = async () => {
      await page.getByRole("button", { name: /Batch review/ }).click();
      await page.getByText("AI Quality Lab · Proofreading").click();
    };
    await open();
    const data = pack("offline", 2);
    data.questions[0].text = "The largest plannet is ____!!";
    await page.getByLabel("Import target").selectOption("general");
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "offline.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
    });
    const lab = page.locator(".proof-lab");
    await lab.getByRole("button", { name: "Run proofreading" }).click();
    await expect(lab.getByRole("status")).toContainText("Local AI is unavailable");
    await page.getByRole("button", { name: /offline-1/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Question text").fill("Edited while offline ____.");
    await dialog.getByRole("button", { name: "Save question", exact: true }).click();
    await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    online = true;
    await lab.getByRole("button", { name: "Retry failed" }).click();
    await expect(lab.getByText(/2 awaiting a decision/)).toBeVisible();
    await expect(lab.getByText(/offline-1 .*stale/)).toBeVisible();
    await lab.getByText(/offline-0 .*2 to review/).click();
    const spelling = lab.locator("article").filter({ hasText: "Remove the extra “n”." });
    await expect(lab.getByText(/Missing t\./)).toHaveCount(0);
    await expect(spelling.locator("mark")).toHaveText(["plannet", "planet"]);
    await spelling.getByRole("button", { name: "Accept correction" }).click();
    await expect(lab.getByRole("status")).toContainText("Saved revision 2");
    await lab.getByRole("button", { name: "Reject suggestion" }).click();
    await expect(lab.getByRole("status")).toContainText("Suggestion rejected");
    await page.reload(); await open();
    await lab.getByText(/offline-0 .*reviewed/).click();
    await expect(lab.getByText(/accepted · saved revision 2/)).toBeVisible();
    await expect(lab.getByText(/rejected ·/)).toBeVisible();
    await lab.getByRole("button", { name: "Open question review" }).click();
    await expect(dialog.getByLabel("Question text")).toHaveValue("The largest planet is ____!!");
    await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
    expect(calls).toBe(1);
    expect(remote).toEqual([]);
  }, ai);
});

test("a cancelled Bruh run keeps clean checks private and resumes only unfinished questions", async ({ page }) => {
  const GiB = 1024 ** 3;
  const calls: string[] = [];
  let interrupted = false;
  const ai = createLocalAI({
    name: "LocalFixture",
    async discover() {
      return { version: "1", models: [{ id: "fixture:2b", completion: true, local: true, bytes: GiB, parameters: 2e9 }] };
    },
    async generate({ prompt, signal }: { prompt: string; signal: AbortSignal }) {
      const source = JSON.parse(prompt.split("\n").at(-1)!).prompt;
      calls.push(source);
      if (calls.length === 2) {
        await new Promise<void>(resolve => signal.addEventListener("abort", () => {
          interrupted = true;
          resolve();
        }, { once: true }));
      }
      return JSON.stringify({ issues: [source.includes("brign") ?
        { field: "prompt", original: "brign", replacement: "bring", category: "spelling", explanation: "Transpose the final letters." } :
        { field: "prompt", category: "none", original: "Can", replacement: "Can", explanation: "Clean quote." }] });
    },
  }, { memory: { totalmem: () => 16 * GiB, freemem: () => 6 * GiB } });
  await page.setViewportSize({ width: 390, height: 844 });
  await withStudio(page, async () => {
    const open = async () => {
      await page.getByRole("button", { name: /Batch review/ }).click();
      await page.getByText("AI Quality Lab · Proofreading").click();
    };
    await open();
    const prompts = ["Can {{player1}} dance?", "Why did {{player1}} brign a spoon?", "Can {{player1}} sing?"];
    const pack = { formatVersion: 1, packType: "production", contentPackId: "party-review",
      questions: prompts.map((prompt, i) => ({ id: "party-review-" + i, prompt, requiredPlayers: 1,
        category: "ordinary-life", contentPackId: "party-review" })) };
    await page.getByLabel("Import target").selectOption("bruh");
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "party.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(pack)),
    });
    const lab = page.locator(".proof-lab");
    await lab.getByRole("button", { name: "Run proofreading" }).click();
    await expect.poll(() => calls.length, { timeout: 25000 }).toBe(2);
    await expect(lab.getByRole("progressbar")).toHaveJSProperty("value", 1);
    await lab.getByRole("button", { name: "Cancel run" }).click();
    await expect.poll(() => interrupted).toBe(true);
    await expect(lab.getByRole("status")).toContainText("Run cancelled");
    await page.reload(); await open();
    await lab.getByRole("button", { name: "Resume remaining" }).click();
    await lab.getByRole("button", { name: "Retry failed" }).click();
    await expect(lab.getByText("2 no issues", { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(lab.getByText("1 awaiting a decision", { exact: false })).toBeVisible();
    await lab.getByRole("checkbox").check();
    await expect(lab.locator(".proof-list details")).toHaveCount(1);
    await lab.getByText(/party-review-1 .*1 to review/).click();
    await expect(lab.locator("mark")).toHaveText(["brign", "bring"]);
    await expect(lab.getByText(/Clean quote/)).toHaveCount(0);
    expect(await lab.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    await lab.getByRole("button", { name: "Accept correction" }).click();
    await expect(lab.getByText("No questions match this filter.")).toBeVisible();
    expect(calls).toEqual([prompts[0], prompts[1], prompts[2], prompts[1]]);
  }, ai);
});

test("an editor uploads a batch, independently approves a row and restores its review", async ({ page }) => {
  await withStudio(page, async () => {
    const navigate = () => page.getByRole("button", { name: /Batch review/ }).click();
    await navigate();
    await page.getByLabel("Import target").selectOption("general");
    const data = pack("browser", 2);
    data.questions[0].text = "Review <strong>this literal text</strong> ____.";
    await page.getByLabel("Choose or drop JSON files").setInputFiles([{
      name: "browser.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
    }, { name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{") }]);
    await expect(page.getByText("2 matching questions")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "broken.json" })).toHaveCount(1);
    await page.getByRole("button", { name: /browser-0/ }).click();
    const dialog = page.getByRole("dialog", { name: "Question review" });
    await dialog.getByRole("combobox", { name: "Decision", exact: true }).selectOption("approved");
    await dialog.getByLabel("Reviewer").fill("Fixture editor");
    await dialog.getByLabel("Reason").fill("Checked this question and its source.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByText(/revision 1 · approved/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.reload(); await navigate();
    await page.getByLabel("Review status").selectOption("approved");
    await expect(page.getByText("1 matching question")).toBeVisible();
    await expect(page.getByRole("button", { name: /browser-0/ })).toBeVisible();
    await page.getByLabel("Review status").selectOption("unreviewed");
    await expect(page.getByRole("button", { name: /browser-1/ })).toBeVisible();
    await page.getByLabel("Import target").selectOption("general");
    await page.getByText("Paste JSON", { exact: true }).click();
    const duplicate = pack("from-paste", 1);
    duplicate.questions[0].text = data.questions[0].text;
    await page.getByLabel("Batch JSON").fill(JSON.stringify(duplicate));
    await page.getByRole("button", { name: "Import pasted JSON" }).click();
    await expect(page.getByRole("button", { name: /from-paste-0/ })).toBeVisible();
    await page.getByRole("button", { name: /from-paste-0/ }).click();
    await dialog.getByRole("combobox", { name: "Decision", exact: true }).selectOption("approved");
    await dialog.getByLabel("Reviewer").fill("Second editor");
    await dialog.getByLabel("Reason", { exact: true }).fill("Checked the source.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByRole("status")).toContainText("Acknowledge the duplicate matches");
    await dialog.getByRole("checkbox", { name: "I reviewed the matching questions" }).check();
    await dialog.getByLabel("Why approve this question despite the matches?").fill("Intentional comparison for another audience.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByText(/revision 1 · approved/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.getByRole("heading", { name: "Import batches" }).evaluate((heading, bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], "dropped.json", { type: "application/json" }));
      heading.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: transfer }));
    }, JSON.stringify(pack("from-drop", 1)));
    await expect(page.getByRole("button", { name: /from-drop-0/ })).toBeVisible();
  });
});

test("visual and raw edits share a draft, and bulk selection survives reload", async ({ page }) => {
  await withStudio(page, async () => {
    const navigate = () => page.getByRole("button", { name: /Batch review/ }).click();
    await navigate();
    await page.getByLabel("Import target").selectOption("general");
    const p = pack("desk", 50);
    p.questions[0].extra = { immutableInVisualMode: 7 };
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "desk.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
    await expect(page.getByText("50 matching questions", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /desk-0\b/ }).click();
    const dialog = page.getByRole("dialog", { name: "Question review" });
    await dialog.getByLabel("Correct answer").fill("revised answer");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const raw = dialog.getByLabel("Question JSON");
    const current = JSON.parse(await raw.inputValue());
    expect(current.correctCompletion).toBe("revised answer");
    expect(current.extra).toEqual({ immutableInVisualMode: 7 });
    await raw.fill("{");
    await expect(dialog.getByRole("button", { name: "Visual editor" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    page.once("dialog", d => d.dismiss());
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(raw).toHaveValue("{");
    await raw.fill(JSON.stringify({ ...current, sourceUrl: "bad" }));
    await expect(dialog.getByText(/invalid sourceUrl/).first()).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Visual editor" }).click();
    await dialog.getByLabel("Source URL").fill("https://example.test/new");
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload(); await navigate();
    await page.getByRole("button", { name: /desk-0\b/ }).click();
    await expect(dialog.getByLabel("Correct answer")).toHaveValue("revised answer");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    expect(JSON.parse(await raw.inputValue()).extra).toEqual(current.extra);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();

    await page.getByRole("button", { name: "Check this page" }).click();
    await expect(page.getByText("25 checked", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Check all matching" }).click();
    await expect(page.getByText("50 checked", { exact: true })).toBeVisible();
    await page.getByLabel("Bulk reviewer").fill("Fixture editor");
    await page.getByLabel("Bulk reason").fill("Checked the source.");
    const apply = page.getByRole("button", { name: "Apply to checked questions" });
    page.once("dialog", async d => { expect(d.message()).toContain("50 checked"); await d.dismiss(); });
    await apply.click();
    await expect(page.getByText("50 checked", { exact: true })).toBeVisible();
    page.once("dialog", d => d.accept()); await apply.click();
    await expect(page.getByText("49 succeeded · 1 failed")).toBeVisible();
    await expect(page.getByText(/Open this question to review its warnings/)).toBeVisible();
    await page.getByRole("button", { name: "Clear checked" }).click();
    await page.getByLabel("Approval state").selectOption("eligible");
    await expect(page.getByText("49 matching questions")).toBeVisible();
    await page.getByRole("button", { name: "Check all matching" }).click();
    await expect(page.getByText("49 checked", { exact: true })).toBeVisible();
    await page.getByLabel("Bulk action").selectOption("select");
    page.once("dialog", d => d.accept()); await apply.click();
    await expect(page.getByText("49 in approved selection · 0 need review")).toBeVisible();
    await page.reload(); await navigate();
    await page.getByLabel("Approval state").selectOption("selected");
    await page.getByLabel("Search questions").fill("desk-49");
    await expect(page.getByText("1 matching question", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /desk-49/ }).click();
    page.once("dialog", d => d.accept());
    await dialog.getByRole("button", { name: "Remove from approved selection" }).click();
    await expect(dialog.getByRole("button", { name: "Add to approved selection" })).toBeEnabled();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByText("No questions match this view.")).toBeVisible();
  });
});

test("editing a selected question keeps the previous approval outdated until explicit reselection", async ({ page }) => {
  await withStudio(page, async () => {
    const navigate = () => page.getByRole("button", { name: /Batch review/ }).click();
    await navigate();
    const batch = pack("audit", 2);
    batch.questions[1].sourceUrl = "invalid";
    await page.getByLabel("Import target").selectOption("general");
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "audit.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(batch)) });
    await expect(page.getByText("2 matching questions", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Check this page" }).click();
    await page.getByLabel("Bulk reviewer").fill("Editor");
    await page.getByLabel("Bulk reason").fill("Checked the sources.");
    page.once("dialog", d => d.accept());
    await page.getByRole("button", { name: "Apply to checked questions" }).click();
    await expect(page.getByText("1 succeeded · 1 failed")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "audit-1" })).toContainText("Resolve validation errors");

    const question = page.getByRole("button", { name: /audit-0/ });
    const dialog = page.getByRole("dialog", { name: "Question review" });
    const close = dialog.getByRole("button", { name: "Close", exact: true });
    const add = dialog.getByRole("button", { name: "Add to approved selection" });
    await question.click();
    page.once("dialog", d => d.accept());
    await add.click();
    await expect(dialog.getByText("Current approval selected.")).toBeVisible();
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const json = dialog.getByLabel("Question JSON");
    await json.fill("{");
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    page.once("dialog", d => d.dismiss());
    await close.click();
    await expect(json).toBeEditable();
    await expect(json).toHaveValue("{");
    page.once("dialog", d => d.accept());
    await close.click();
    await page.reload(); await navigate();
    await page.getByLabel("Approval state").selectOption("selected");
    await question.click();
    await expect(dialog.getByLabel("Question text")).toHaveValue(batch.questions[0].text);
    await expect(dialog.getByText(/revision 1 · approved/)).toBeVisible();
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const newText = "Which revised question is on screen ____?";
    await json.fill(JSON.stringify({ ...batch.questions[0], text: newText }));
    await dialog.getByRole("button", { name: "Visual editor" }).click();
    await expect(dialog.getByLabel("Question text")).toHaveValue(newText);
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · stale-approval/)).toBeVisible();
    await close.click();
    await expect(page.getByText("No questions match this view.")).toBeVisible();
    await page.reload(); await navigate();
    await page.getByLabel("Approval state").selectOption("outdated");
    await expect(question).toContainText(newText);
    await question.click();
    await dialog.getByLabel("Decision", { exact: true }).selectOption("approved");
    await dialog.getByLabel("Reviewer", { exact: true }).fill("Second editor");
    await dialog.getByLabel("Reason", { exact: true }).fill("Reviewed revised wording.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByText(/revision 2 · approved/)).toBeVisible();
    await expect(dialog.getByText("Previous selection needs review.")).toBeVisible();
    page.once("dialog", d => d.accept());
    await add.click();
    await expect(dialog.getByText("Current approval selected.")).toBeVisible();
    await close.click();
    await expect(page.getByText("No questions match this view.")).toBeVisible();
    await page.getByLabel("Approval state").selectOption("selected");
    await expect(question).toContainText(newText);
  });
});

test("General editorial evidence stays synchronized and becomes publication-ready only after review", async ({ page }) => {
  await withStudio(page, async () => {
    await page.getByRole("button", { name: /Batch review/ }).click();
    await page.getByLabel("Import target").selectOption("general");
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "evidence.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(pack("evidence", 1))) });
    await page.getByRole("button", { name: /evidence-0/ }).click();
    const dialog = page.getByRole("dialog", { name: "Question review" });
    const readiness = dialog.getByRole("region", { name: "Publication readiness" });
    const approve = async () => {
      await dialog.getByLabel("Decision", { exact: true }).selectOption("approved");
      await dialog.getByLabel("Reviewer", { exact: true }).fill("Editor");
      await dialog.getByLabel("Reason", { exact: true }).fill("Checked the evidence.");
      await dialog.getByRole("button", { name: "Record decision" }).click();
    };
    await approve();
    await expect(dialog.getByText(/revision 1 · approved/)).toBeVisible();
    await expect(readiness).toContainText("underlyingClaimSummary is required");
    await dialog.getByLabel("Topic ID", { exact: true }).fill("space");
    await dialog.getByLabel("Subtopic ID", { exact: true }).fill("moon");
    await dialog.getByLabel("Question type", { exact: true }).fill("identification");
    await dialog.getByLabel("Underlying claim summary").fill("The Moon rotates once per orbit.");
    await dialog.getByLabel("Repetition review outcome").selectOption("no-known-overlap");
    await dialog.getByLabel("Repetition review note").fill("Compared the lunar questions.");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const raw = dialog.getByLabel("Editorial metadata JSON");
    const metadata = JSON.parse(await raw.inputValue());
    expect(metadata.repetitionReview).toEqual({ outcome: "no-known-overlap", note: "Compared the lunar questions." });
    metadata.repetitionReview = { outcome: "flagged", note: "A related question concerns lunar motion." };
    await raw.fill(JSON.stringify(metadata));
    await dialog.getByRole("button", { name: "Visual editor" }).click();
    await expect(dialog.getByLabel("Repetition review outcome")).toHaveValue("flagged");
    await expect(dialog.getByLabel("Repetition review note")).toHaveValue(metadata.repetitionReview.note);
    page.once("dialog", d => d.dismiss());
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · stale-approval/)).toBeVisible();
    await expect(readiness).toContainText("This revision needs a current editorial approval.");
    await approve();
    await expect(readiness.getByText("Publication-ready", { exact: true })).toBeVisible();
    page.once("dialog", d => d.accept());
    await dialog.getByRole("button", { name: "Add to approved selection" }).click();
    await expect(dialog.getByText("Current approval selected.")).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByLabel("Check evidence-0").check();
    await page.getByText("Generate or reopen a candidate").click();
    await page.getByLabel("Candidate game").selectOption("general");
    await page.getByLabel("Destination pack ID").fill("browser-out");
    await page.getByRole("button", { name: "Inspect checked questions" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "evidence-0 · revision 2" })).toContainText("selection version 1");
    await page.getByRole("button", { name: "Generate immutable candidate" }).click();
    await expect(page.getByText(/Immutable candidate saved/)).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: /Batch review/ }).click();
    await page.getByText("Generate or reopen a candidate").click();
    await page.getByRole("button", { name: "Load saved candidates" }).click();
    await expect(page.getByText("1 saved candidate", { exact: true })).toBeVisible();
    await page.getByLabel("Saved candidates", { exact: true }).selectOption({ index: 1 });
    await page.getByRole("button", { name: "Send to editorial review" }).click();
    const review = page.getByRole("dialog");
    await expect(review.getByRole("heading", { name: "Human editorial review" })).toBeVisible();
    await expect(review.getByText("No current review for these saved bytes.")).toBeVisible();
    await expect(review.getByLabel("Game target")).toBeDisabled();
    await expect(review.getByRole("button", { name: "Save candidate" })).toHaveCount(0);
    await expect(review.getByLabel("out-classifications.json", { exact: false })).not.toBeEditable();
  });
});

test("Anime and Bruh editors preserve native fields and recover from invalid intermediate input", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await withStudio(page, async () => {
    await page.getByRole("button", { name: /Batch review/ }).click();
    const dialog = page.getByRole("dialog", { name: "Question review" });
    const upload = async (game: string, filename: string, contents: unknown) => {
      await page.getByLabel("Import target").selectOption(game);
      await page.getByLabel("Choose or drop JSON files").setInputFiles({
        name: filename, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(contents)) });
    };
    await upload("anime", "anime-edit.json", pack("anime-edit", 1));
    await page.getByRole("button", { name: /anime-edit-0/ }).click();
    await expect(dialog.getByLabel("Franchise ID")).toBeVisible();
    expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    await dialog.getByLabel("Difficulty").fill("hard");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const metadata = dialog.getByLabel("Editorial metadata JSON");
    await metadata.fill("[");
    await expect(dialog.getByRole("button", { name: "Visual editor" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    await metadata.fill("{}");
    await dialog.getByRole("button", { name: "Visual editor" }).click();
    await expect(dialog.getByLabel("Difficulty")).toHaveValue("hard");
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await upload("bruh", "party-edit.json", { formatVersion: 1, packType: "production", contentPackId: "party-edit",
      questions: [{ id: "party-edit-1", prompt: "Where will {{player1}} fly?", requiredPlayers: 1, category: "ordinary-life", contentPackId: "party-edit" }] });
    await page.getByRole("button", { name: /party-edit-1/ }).click();
    await dialog.getByLabel("Required players").fill("2");
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    await dialog.getByLabel("Prompt", { exact: true }).fill("What can {{player1}} teach {{player2}}?");
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
    await expect(dialog.getByText("What can Player 1 teach Player 2?")).toBeVisible();
    await dialog.getByLabel("Category", { exact: true }).fill("unsaved");
    page.once("dialog", d => d.accept());
    await dialog.getByRole("button", { name: "Discard edits" }).click();
    await expect(dialog.getByLabel("Category", { exact: true })).toHaveValue("ordinary-life");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const native = JSON.parse(await dialog.getByLabel("Question JSON").inputValue());
    expect(native.requiredPlayers).toBe(2);
    expect(native.contentPackId).toBe("party-edit");
  });
});
