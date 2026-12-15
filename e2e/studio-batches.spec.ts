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
    const name = req.url === "/" ? "/index.html" : (req.url ?? "");
    if (name !== "/index.html" && !/^\/assets\/[\w.-]+$/.test(name)) {
      res.writeHead(404).end();
      return;
    }
    const type = name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css" : "text/html";
    res.writeHead(200, { "Content-Type": type });
    res.end(fs.readFileSync(path.join(output, name)));
  });
  try {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    // Compile with this fixture's same-origin API. Production and personal local storage stay outside the fixture.
    execFileSync(process.execPath, ["../client/node_modules/vite/bin/vite.js", "build", "--outDir", output], {
      cwd: path.resolve(__dirname, "../studio"),
      env: {
        ...process.env,
        STUDIO_API_PORT: String(port),
        STUDIO_UI_PORT: String(port === 43202 ? 43203 : 43202),
      },
      stdio: "pipe",
    });
    await page.goto("http://127.0.0.1:" + port);
    await run();
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    workspace.close();
  }
}

async function navigate(page: Page, name: string) {
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  if ((await menu.isVisible()) && (await menu.getAttribute("aria-expanded")) === "false") await menu.click();
  await page.getByRole("navigation", { name: "Studio" }).getByRole("link", { name, exact: true }).click();
}
async function intake(page: Page) {
  await navigate(page, "Review");
  await page.getByRole("link", { name: "Import batch", exact: true }).click();
}
async function submitFiles(page: Page) {
  await page.getByRole("button", { name: /^Import [0-9]+ files?$/ }).click();
  await expect(page.getByRole("status")).toContainText("Import finished.");
}
async function openQueue(page: Page) {
  await navigate(page, "Review");
  await page.getByRole("link", { name: "Question queue" }).click();
  await page.getByText("Filters", { exact: true }).click();
}
async function confirmBulk(page: Page) {
  const prompt = page.getByRole("dialog");
  await expect(prompt.locator("li").first()).toBeVisible();
  const hidden = prompt.getByRole("checkbox", { name: /checked outside this page/ });
  if (await hidden.count()) {
    await expect(prompt.getByRole("button", { name: /^Confirm / })).toBeDisabled();
    await hidden.check();
  }
  await prompt.getByRole("button", { name: /^Confirm / }).click();
}

test("local model diagnostics are opt-in and independent of the question queue", async ({ page }) => {
  const GiB = 1024 ** 3;
  const calls: string[] = [];
  let online = false;
  const ai = createLocalAI(
    {
      name: "Fixture",
      async discover() {
        calls.push("discover");
        if (!online) throw Error("private diagnostic detail");
        return {
          version: "1.0",
          models: [2, 4, 8].map((n) => ({
            id: "example:" + n + "b",
            completion: true,
            local: true,
            bytes: (n * GiB) / 2,
            parameters: n * 1e9,
          })),
        };
      },
      async generate({ model }: { model: string }) {
        calls.push(model);
        return '{"first":"lime","last":"pear"}';
      },
    },
    { memory: { totalmem: () => 16 * GiB, freemem: () => 6 * GiB } },
  );
  await withStudio(
    page,
    async () => {
      await navigate(page, "AI Quality Lab");
      await page.getByText("Local AI · Runtime check").click();
      const check = page.getByRole("button", { name: "Check local models" });
      const run = page.getByRole("button", { name: "Test inference" });
      await expect(run).toBeDisabled();
      expect(calls).toEqual([]);
      await check.click();
      await expect(page.getByText(/Local AI is unavailable/)).toBeVisible();
      await intake(page);
      await expect(page.getByLabel("Choose or drop JSON files")).toBeEnabled();
      await navigate(page, "AI Quality Lab");
      await page.getByText("Local AI · Runtime check").click();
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
      expect(calls.filter((value) => value !== "discover")).toEqual(["example:4b", "example:2b"]);
    },
    ai,
  );
});

test("offline proofreading resumes after a model failure and keeps correction decisions separate from approval", async ({
  page,
}) => {
  const GiB = 1024 ** 3;
  let online = false,
    calls = 0;
  const ai = createLocalAI(
    {
      name: "LocalFixture",
      async discover() {
        if (!online) throw Error("runtime down");
        return {
          version: "1",
          models: [{ id: "proof:3b", completion: true, local: true, bytes: GiB, parameters: 3e9 }],
        };
      },
      async generate({ prompt }: { prompt: string }) {
        calls++;
        if (!prompt.includes("plannet"))
          return JSON.stringify({
            issues: [
              {
                field: "text",
                category: "none",
                original: "Question",
                replacement: "Question",
                explanation: "No issues.",
              },
            ],
          });
        return JSON.stringify({
          issues: [
            {
              field: "text",
              original: "plannet",
              replacement: "planet",
              category: "spelling",
              explanation: "Missing t.",
            },
            {
              field: "text",
              original: "!!",
              replacement: ".",
              category: "punctuation",
              explanation: "End with one period.",
            },
          ],
        });
      },
    },
    { memory: { totalmem: () => 16 * GiB, freemem: () => 6 * GiB } },
  );
  const remote: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    remote.push(url.hostname);
    return route.abort();
  });
  await withStudio(
    page,
    async () => {
      const open = async () => {
        await navigate(page, "AI Quality Lab");
      };
      await intake(page);
      const data = pack("offline", 2);
      data.questions[0].text = "The largest plannet is ____!!";
      await page.getByLabel("Import target").selectOption("general");
      await page.getByLabel("Choose or drop JSON files").setInputFiles({
        name: "offline.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
      await submitFiles(page);
      await open();
      const lab = page.locator(".proof-lab");
      await lab.getByRole("button", { name: "Run proofreading" }).click();
      await expect(lab.getByRole("status")).toContainText("Local AI is unavailable");
      await navigate(page, "Content");
      await page.getByRole("link", { name: /offline-1/ }).click();
      const dialog = page.getByRole("main");
      await dialog.getByLabel("Question text").fill("Edited while offline ____.");
      await dialog.getByRole("button", { name: "Save question", exact: true }).click();
      await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
      await dialog.getByRole("button", { name: "Close", exact: true }).click();
      await open();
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
      await page.reload();
      await open();
      await lab.getByText(/offline-0 .*reviewed/).click();
      await expect(lab.getByText(/accepted · saved revision 2/)).toBeVisible();
      await expect(lab.getByText(/rejected ·/)).toBeVisible();
      await lab.getByRole("button", { name: "Open question review" }).click();
      await expect(dialog.getByLabel("Question text")).toHaveValue("The largest planet is ____!!");
      await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
      expect(calls).toBe(1);
      expect(remote).toEqual([]);
    },
    ai,
  );
});

test("a cancelled Bruh run keeps clean checks private and resumes only unfinished questions", async ({
  page,
}) => {
  const GiB = 1024 ** 3;
  const calls: string[] = [];
  let interrupted = false;
  const ai = createLocalAI(
    {
      name: "LocalFixture",
      async discover() {
        return {
          version: "1",
          models: [{ id: "fixture:2b", completion: true, local: true, bytes: GiB, parameters: 2e9 }],
        };
      },
      async generate({ prompt, signal }: { prompt: string; signal: AbortSignal }) {
        const source = JSON.parse(prompt.split("\n").at(-1)!).prompt;
        calls.push(source);
        if (calls.length === 2) {
          await new Promise<void>((resolve) =>
            signal.addEventListener(
              "abort",
              () => {
                interrupted = true;
                resolve();
              },
              { once: true },
            ),
          );
        }
        return JSON.stringify({
          issues: [
            source.includes("brign")
              ? {
                  field: "prompt",
                  original: "brign",
                  replacement: "bring",
                  category: "spelling",
                  explanation: "Transpose the final letters.",
                }
              : {
                  field: "prompt",
                  category: "none",
                  original: "Can",
                  replacement: "Can",
                  explanation: "Clean quote.",
                },
          ],
        });
      },
    },
    { memory: { totalmem: () => 16 * GiB, freemem: () => 6 * GiB } },
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await withStudio(
    page,
    async () => {
      const open = async () => {
        await navigate(page, "AI Quality Lab");
      };
      await intake(page);
      const prompts = [
        "Can {{player1}} dance?",
        "Why did {{player1}} brign a spoon?",
        "Can {{player1}} sing?",
      ];
      const pack = {
        formatVersion: 1,
        packType: "production",
        contentPackId: "party-review",
        questions: prompts.map((prompt, i) => ({
          id: "party-review-" + i,
          prompt,
          requiredPlayers: 1,
          category: "ordinary-life",
          contentPackId: "party-review",
        })),
      };
      await page.getByLabel("Import target").selectOption("bruh");
      await page.getByLabel("Choose or drop JSON files").setInputFiles({
        name: "party.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(pack)),
      });
      await submitFiles(page);
      await open();
      const lab = page.locator(".proof-lab");
      await lab.getByRole("button", { name: "Run proofreading" }).click();
      await expect.poll(() => calls.length, { timeout: 25000 }).toBe(2);
      await expect(lab.getByRole("progressbar")).toHaveJSProperty("value", 1);
      await lab.getByRole("button", { name: "Cancel run" }).click();
      await expect.poll(() => interrupted).toBe(true);
      await expect(lab.getByRole("status")).toContainText("Run cancelled");
      await page.reload();
      await open();
      await lab.getByRole("button", { name: "Resume remaining" }).click();
      await lab.getByRole("button", { name: "Retry failed" }).click();
      await expect(lab.getByText("2 no issues", { exact: true })).toBeVisible({ timeout: 20000 });
      await expect(lab.getByText("1 awaiting a decision", { exact: false })).toBeVisible();
      await lab.getByRole("checkbox").check();
      await expect(lab.locator(".proof-list details")).toHaveCount(1);
      await lab.getByText(/party-review-1 .*1 to review/).click();
      await expect(lab.locator("mark")).toHaveText(["brign", "bring"]);
      await expect(lab.getByText(/Clean quote/)).toHaveCount(0);
      expect(await lab.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      await lab.getByRole("button", { name: "Accept correction" }).click();
      await expect(lab.getByText("No questions match this filter.")).toBeVisible();
      expect(calls).toEqual([prompts[0], prompts[1], prompts[2], prompts[1]]);
    },
    ai,
  );
});

test("an editor uploads a batch, independently approves a row and restores its review", async ({ page }) => {
  await withStudio(page, async () => {
    await intake(page);
    await page.getByLabel("Import target").selectOption("general");
    const data = pack("browser", 2);
    data.questions[0].text = "Review <strong>this literal text</strong> ____.";
    await page.getByLabel("Choose or drop JSON files").setInputFiles([
      {
        name: "browser.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      },
      { name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{") },
    ]);
    await submitFiles(page);
    await expect(page.getByRole("listitem").filter({ hasText: "broken.json" })).toHaveCount(1);
    await openQueue(page);
    await expect(page.getByText("2 matching questions")).toBeVisible();
    await page.getByRole("link", { name: /browser-0/ }).click();
    const dialog = page.getByRole("main");
    await dialog.getByRole("combobox", { name: "Decision", exact: true }).selectOption("approved");
    await dialog.getByLabel("Reviewer").fill("Fixture editor");
    await dialog.getByLabel("Reason").fill("Checked this question and its source.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByText(/revision 1 · approved/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await openQueue(page);
    await page.getByLabel("Review status").selectOption("approved");
    await expect(page.getByText("1 matching question")).toBeVisible();
    await expect(page.getByRole("link", { name: /browser-0/ })).toBeVisible();
    await page.getByLabel("Review status").selectOption("unreviewed");
    await expect(page.getByRole("link", { name: /browser-1/ })).toBeVisible();
    await intake(page);
    await page.getByLabel("Import target").selectOption("general");
    await page.getByText("Paste JSON", { exact: true }).click();
    const duplicate = pack("from-paste", 1);
    duplicate.questions[0].text = data.questions[0].text;
    await page.getByLabel("Batch JSON").fill(JSON.stringify(duplicate));
    await page.getByRole("button", { name: "Import pasted JSON" }).click();
    await page.getByRole("link", { name: "Open batch", exact: true }).click();
    await expect(page.getByRole("link", { name: /from-paste-0/ })).toBeVisible();
    await page.getByRole("link", { name: /from-paste-0/ }).click();
    await dialog.getByRole("combobox", { name: "Decision", exact: true }).selectOption("approved");
    await dialog.getByLabel("Reviewer").fill("Second editor");
    await dialog.getByLabel("Reason", { exact: true }).fill("Checked the source.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByRole("status")).toContainText("Acknowledge the duplicate matches");
    await dialog.getByRole("checkbox", { name: "I reviewed the matching questions" }).check();
    await dialog
      .getByLabel("Why approve this question despite the matches?")
      .fill("Intentional comparison for another audience.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByText(/revision 1 · approved/)).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await intake(page);
    await page.getByLabel("Import target").selectOption("general");
    await page.getByRole("heading", { name: "Import batches" }).evaluate(
      (heading, bytes) => {
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], "dropped.json", { type: "application/json" }));
        heading.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: transfer }));
      },
      JSON.stringify(pack("from-drop", 1)),
    );
    await submitFiles(page);
    await openQueue(page);
    await expect(page.getByRole("link", { name: /from-drop-0/ })).toBeVisible();
  });
});

test("visual and raw edits share a draft, and bulk selection survives reload", async ({ page }) => {
  await withStudio(page, async () => {
    await intake(page);
    await page.getByLabel("Import target").selectOption("general");
    const p = pack("desk", 50);
    p.questions[0].extra = { immutableInVisualMode: 7 };
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "desk.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
    await submitFiles(page);
    await openQueue(page);
    await expect(page.getByText("50 matching questions", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /desk-0\b/ }).click();
    const dialog = page.getByRole("main");
    await dialog.getByLabel("Correct answer").fill("revised answer");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const raw = dialog.getByLabel("Question JSON");
    const current = JSON.parse(await raw.inputValue());
    expect(current.correctCompletion).toBe("revised answer");
    expect(current.extra).toEqual({ immutableInVisualMode: 7 });
    await raw.fill("{");
    await expect(dialog.getByRole("button", { name: "Visual editor" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    page.once("dialog", (d) => d.dismiss());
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
    await page.reload();
    await openQueue(page);
    await page.getByRole("link", { name: /desk-0\b/ }).click();
    await expect(dialog.getByLabel("Correct answer")).toHaveValue("revised answer");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    expect(JSON.parse(await raw.inputValue()).extra).toEqual(current.extra);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();

    await page.getByRole("checkbox", { name: "Check this page" }).check();
    await expect(page.getByText("25 checked", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Check all matching" }).click();
    await expect(page.getByText("50 checked", { exact: true })).toBeVisible();
    await page.getByText("Bulk operations", { exact: true }).click();
    await expect(page.getByLabel("Bulk action")).toHaveValue("");
    await page.getByLabel("Bulk action").selectOption("approved");
    await page.getByLabel("Bulk reviewer").fill("Fixture editor");
    await page.getByLabel("Bulk reason").fill("Checked the source.");
    const apply = page.getByRole("button", { name: "Apply to checked questions" });
    await apply.click();
    await expect(page.getByRole("dialog")).toContainText("50 checked");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("50 checked", { exact: true })).toBeVisible();
    await apply.click();
    await confirmBulk(page);
    await expect(page.getByText("49 succeeded · 1 failed")).toBeVisible();
    await expect(page.getByText(/Open this question to review its warnings/)).toBeVisible();
    await page.getByRole("button", { name: "Clear checked" }).click();
    await page.getByLabel("Approval state").selectOption("eligible");
    await expect(page.getByText("49 matching questions")).toBeVisible();
    await page.getByRole("button", { name: "Check all matching" }).click();
    await expect(page.getByText("49 checked", { exact: true })).toBeVisible();
    await page.getByLabel("Bulk action").selectOption("select");
    await apply.click();
    await confirmBulk(page);
    await expect(page.getByText("49 in approved selection · 0 need review")).toBeVisible();
    await page.reload();
    await openQueue(page);
    await page.getByLabel("Approval state").selectOption("selected");
    await page.getByLabel("Search questions").fill("desk-49");
    await expect(page.getByText("1 matching question", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /desk-49/ }).click();
    page.once("dialog", (d) => d.accept());
    await dialog.getByRole("button", { name: "Remove from approved selection" }).click();
    await expect(dialog.getByRole("button", { name: "Add to approved selection" })).toBeEnabled();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByText("No questions match this view.")).toBeVisible();
  });
});

test("editing a selected question keeps the previous approval outdated until explicit reselection", async ({
  page,
}) => {
  await withStudio(page, async () => {
    await intake(page);
    const batch = pack("audit", 2);
    batch.questions[1].sourceUrl = "invalid";
    await page.getByLabel("Import target").selectOption("general");
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "audit.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(batch)),
    });
    await submitFiles(page);
    await openQueue(page);
    await expect(page.getByText("2 matching questions", { exact: true })).toBeVisible();
    await page.getByRole("checkbox", { name: "Check this page" }).check();
    await page.getByText("Bulk operations", { exact: true }).click();
    await expect(page.getByLabel("Bulk action")).toHaveValue("");
    await page.getByLabel("Bulk action").selectOption("approved");
    await page.getByLabel("Bulk reviewer").fill("Editor");
    await page.getByLabel("Bulk reason").fill("Checked the sources.");
    await page.getByRole("button", { name: "Apply to checked questions" }).click();
    await confirmBulk(page);
    await expect(page.getByText("1 succeeded · 1 failed")).toBeVisible();
    const outcomes = page.getByRole("region", { name: "Bulk results" });
    await expect(outcomes.getByRole("listitem").filter({ hasText: "audit-1" })).toContainText(
      "Resolve validation errors",
    );

    const question = page.getByRole("link", { name: /audit-0/ });
    const dialog = page.getByRole("main");
    const close = dialog.getByRole("button", { name: "Close", exact: true });
    const add = dialog.getByRole("button", { name: "Add to approved selection" });
    await question.click();
    page.once("dialog", (d) => d.accept());
    await add.click();
    await expect(dialog.getByText("Current approval selected.")).toBeVisible();
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const json = dialog.getByLabel("Question JSON");
    await json.fill("{");
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    page.once("dialog", (d) => d.dismiss());
    await close.click();
    await expect(json).toBeEditable();
    await expect(json).toHaveValue("{");
    page.once("dialog", (d) => d.accept());
    await close.click();
    await page.reload();
    await openQueue(page);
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
    await page.reload();
    await openQueue(page);
    await page.getByLabel("Approval state").selectOption("outdated");
    await expect(question).toContainText(newText);
    await question.click();
    await dialog.getByLabel("Decision", { exact: true }).selectOption("approved");
    await dialog.getByLabel("Reviewer", { exact: true }).fill("Second editor");
    await dialog.getByLabel("Reason", { exact: true }).fill("Reviewed revised wording.");
    await dialog.getByRole("button", { name: "Record decision" }).click();
    await expect(dialog.getByText(/revision 2 · approved/)).toBeVisible();
    await expect(dialog.getByText("Previous selection needs review.")).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await add.click();
    await expect(dialog.getByText("Current approval selected.")).toBeVisible();
    await close.click();
    await expect(page.getByText("No questions match this view.")).toBeVisible();
    await page.getByLabel("Approval state").selectOption("selected");
    await expect(question).toContainText(newText);
  });
});

test("General editorial evidence stays synchronized and becomes publication-ready only after review", async ({
  page,
}) => {
  await withStudio(page, async () => {
    await intake(page);
    await page.getByLabel("Import target").selectOption("general");
    await page.getByLabel("Choose or drop JSON files").setInputFiles({
      name: "evidence.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(pack("evidence", 1))),
    });
    await submitFiles(page);
    await openQueue(page);
    await page.getByRole("link", { name: /evidence-0/ }).click();
    const dialog = page.getByRole("main");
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
    expect(metadata.repetitionReview).toEqual({
      outcome: "no-known-overlap",
      note: "Compared the lunar questions.",
    });
    metadata.repetitionReview = { outcome: "flagged", note: "A related question concerns lunar motion." };
    await raw.fill(JSON.stringify(metadata));
    await dialog.getByRole("button", { name: "Visual editor" }).click();
    await expect(dialog.getByLabel("Repetition review outcome")).toHaveValue("flagged");
    await expect(dialog.getByLabel("Repetition review note")).toHaveValue(metadata.repetitionReview.note);
    page.once("dialog", (d) => d.dismiss());
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · stale-approval/)).toBeVisible();
    await expect(readiness).toContainText("This revision needs a current editorial approval.");
    await approve();
    await expect(readiness.getByText("Ready for candidate", { exact: true })).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await dialog.getByRole("button", { name: "Add to approved selection" }).click();
    await expect(dialog.getByText("Current approval selected.")).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("link", { name: "Approved selection", exact: true }).click();
    await page.getByLabel("Check evidence-0").check();
    await page.getByText("Inspect candidate subset").click();
    await page.getByLabel("Candidate game").selectOption("general");
    await page.getByLabel("Destination pack ID").fill("browser-out");
    await page.getByRole("button", { name: "Inspect checked questions" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "evidence-0 · revision 2" })).toContainText(
      "selection version 1",
    );
    await page.getByRole("button", { name: "Generate immutable candidate" }).click();
    await expect(page.getByText(/Immutable candidate saved/)).toBeVisible();
    await page.reload();
    await navigate(page, "Review");
    await page.getByRole("link", { name: "Candidates", exact: true }).click();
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

test("Anime and Bruh editors preserve native fields and recover from invalid intermediate input", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await withStudio(page, async () => {
    const dialog = page.getByRole("main");
    const upload = async (game: string, filename: string, contents: unknown) => {
      await intake(page);
      await page.getByLabel("Import target").selectOption(game);
      await page.getByLabel("Choose or drop JSON files").setInputFiles({
        name: filename,
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(contents)),
      });
      await submitFiles(page);
      await openQueue(page);
    };
    await upload("anime", "anime-edit.json", pack("anime-edit", 1));
    await page.getByRole("link", { name: /anime-edit-0/ }).click();
    await expect(dialog.getByLabel("Franchise ID")).toBeVisible();
    expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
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
    await upload("bruh", "party-edit.json", {
      formatVersion: 1,
      packType: "production",
      contentPackId: "party-edit",
      questions: [
        {
          id: "party-edit-1",
          prompt: "Where will {{player1}} fly?",
          requiredPlayers: 1,
          category: "ordinary-life",
          contentPackId: "party-edit",
        },
      ],
    });
    await page.getByRole("link", { name: /party-edit-1/ }).click();
    await dialog.getByLabel("Required players").fill("2");
    await expect(dialog.getByRole("button", { name: "Save question" })).toBeDisabled();
    await dialog.getByLabel("Prompt", { exact: true }).fill("What can {{player1}} teach {{player2}}?");
    await dialog.getByRole("button", { name: "Save question" }).click();
    await expect(dialog.getByText(/revision 2 · unreviewed/)).toBeVisible();
    await expect(dialog.getByText("What can Player 1 teach Player 2?")).toBeVisible();
    await dialog.getByLabel("Category", { exact: true }).fill("unsaved");
    page.once("dialog", (d) => d.accept());
    await dialog.getByRole("button", { name: "Discard edits" }).click();
    await expect(dialog.getByLabel("Category", { exact: true })).toHaveValue("ordinary-life");
    await dialog.getByRole("button", { name: "Raw JSON" }).click();
    const native = JSON.parse(await dialog.getByLabel("Question JSON").inputValue());
    expect(native.requiredPlayers).toBe(2);
    expect(native.contentPackId).toBe("party-edit");
  });
});

test("six destinations, scoped dashboard, keyboard returns and accessible queue density", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await withStudio(page, async () => {
    const destinations = page.getByRole("navigation", { name: "Studio" }).getByRole("link");
    await expect(destinations).toHaveText([
      "Overview",
      "Content",
      "Review",
      "AI Quality Lab",
      "Publish & Release",
      "Settings",
    ]);
    await intake(page);
    const sample = pack("return", 26);
    sample.questions[0].sourceUrl = "bad";
    sample.questions[2].category = "history";
    await page.getByLabel("Import target").selectOption("general");
    await page
      .getByLabel("Choose or drop JSON files")
      .setInputFiles({
        name: "return.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(sample)),
      });
    await expect(page.getByText("Import 1 file", { exact: true })).toBeEnabled();
    await submitFiles(page);
    await navigate(page, "Overview");
    await expect(page.locator(".lead .primary")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "26 questions" })).toBeVisible();
    await page.getByRole("link", { name: "1 affected" }).click();
    await expect(page.locator(".workspace-row")).toHaveCount(1);
    await expect(page.locator(".workspace-row")).toContainText("return-0");
    await navigate(page, "Content");
    await expect(page.locator(".workspace-row")).toHaveCount(25);
    await measureQueue(page, "Library");
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    await page.addStyleTag({ content: ":root {font-size:200% !important}" });
    await expect(page.getByLabel("Search questions")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const last = page.getByRole("link", { name: /return-25/ });
    await last.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Question text")).toHaveValue(sample.questions[25].text);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(last).toBeFocused();
    await expect(page.getByText("Page 2 of 2")).toBeVisible();
    await page.goForward();
    await expect(page.getByLabel("Question text")).toBeVisible();
    await page.goBack();
    await expect(last).toBeFocused();
    expect(errors).toEqual([]);
  });
});

test("reviewing hidden checks shows the exact frozen subset before applying a bulk change", async ({
  page,
}) => {
  await withStudio(page, async () => {
    await intake(page);
    const data = pack("scope", 30);
    await page.getByLabel("Import target").selectOption("general");
    await page
      .getByLabel("Choose or drop JSON files")
      .setInputFiles({
        name: "scope.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
    await submitFiles(page);
    await navigate(page, "Content");
    await page.getByLabel("Check scope-0", { exact: true }).check();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByLabel("Check scope-29", { exact: true }).check();
    await page.getByLabel("Search questions").fill("scope-15");
    await expect(page.getByText("2 outside this page", { exact: true })).toBeVisible();
    await page.getByText("Bulk operations", { exact: true }).click();
    await page.getByLabel("Bulk action").selectOption("category");
    await page.getByLabel("New value").fill("science");
    await page.getByRole("button", { name: "Apply to checked questions" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm.getByRole("listitem")).toHaveCount(2);
    await expect(confirm).toContainText("scope-0");
    await expect(confirm).toContainText("scope-29");
    await expect(confirm).not.toContainText("scope-15");
    await confirmBulk(page);
    await expect(page.getByText("2 succeeded · 0 failed")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByText("Filters", { exact: true }).click();
    await page.getByLabel("Category", { exact: true }).selectOption({ label: "science" });
    await expect(page.locator(".workspace-row")).toHaveCount(2);
    await expect(page.locator(".workspace-row").last()).toContainText("scope-29");
  });
});

test("repository browsing is read only with pack filters, inventory, settings and local-only diagnostics", async ({
  page,
}) => {
  const outbound: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" || !r.url().startsWith("http://127.0.0.1:")) outbound.push(r.url());
  });
  await withStudio(page, async () => {
    await navigate(page, "Content");
    await page.getByRole("link", { name: "Packs", exact: true }).click();
    await page.getByLabel("Game", { exact: true }).selectOption("bruh");
    await expect(page.getByText("Development fixture", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "View questions" }).click();
    await expect(page.getByRole("link", { name: /Where is/ })).toBeVisible();
    await page.getByRole("link", { name: /Where is/ }).click();
    await expect(page.getByRole("blockquote")).toHaveText("Where is {{player1}}?");
    await expect(page.getByRole("button", { name: "Save question" })).toHaveCount(0);
    await page.getByRole("button", { name: "Back to results" }).click();
    await expect(page.getByRole("link", { name: /Where is/ })).toBeFocused();
    await page.getByRole("link", { name: "Coverage", exact: true }).click();
    await expect(page.getByText(/Required players ·/)).toBeVisible();
    await navigate(page, "Settings");
    await page.getByRole("link", { name: "Open runtime diagnostics" }).click();
    await expect(page.getByRole("button", { name: "Check local models" })).toBeVisible();
    expect(outbound).toEqual([]);
  });
});

async function measureQueue(page: Page, label: string) {
  for (const [width, height, limit] of [
    [1440, 900, 360],
    [1280, 720, 360],
    [768, 1024, 400],
    [390, 844, 420],
    [320, 640, 420],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const measurements = await page.evaluate(() => {
      const rows = document.querySelectorAll(".workspace-row");
      return {
        top: rows[0].getBoundingClientRect().top + scrollY,
        bottom: rows[3].getBoundingClientRect().bottom + scrollY,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    console.log(label, width, measurements);
    expect(measurements.overflow).toBeLessThanOrEqual(0);
    expect(measurements.top).toBeLessThanOrEqual(limit);
    if (width === 1280) expect(measurements.bottom).toBeLessThanOrEqual(height);
  }
}
test("six-row batch opens directly, fits the viewport and detects a concurrent edit with unchanged total", async ({
  page,
}) => {
  await withStudio(page, async () => {
    await intake(page);
    await page.getByLabel("Import target").selectOption("general");
    await page
      .getByLabel("Choose or drop JSON files")
      .setInputFiles({
        name: "moonshots.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(pack("moon", 6))),
      });
    await submitFiles(page);
    await navigate(page, "Overview");
    await page.getByRole("link", { name: "Open batch", exact: true }).click();
    await expect(page.locator(".workspace-row")).toHaveCount(6);
    await measureQueue(page, "Batch");
    await page.getByText("Filters", { exact: true }).click();
    await page.getByLabel("Sort questions").selectOption("id");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.getByText("6 matching questions")).toBeVisible();
    await page.getByText("Batch details · moonshots.json").click();
    await expect(page.getByLabel("Batch target")).toBeDisabled();
    await page.getByRole("button", { name: "Edit batch details" }).click();
    await page.getByLabel("Shared editorial note").fill("Do not lose me");
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.getByRole("link", { name: "Review next" }).click();
    await expect(page.getByLabel("Shared editorial note")).toHaveValue("Do not lose me");
    const other = await page.context().newPage();
    try {
      await other.goto(new URL("/#content", page.url()).href);
      await other.getByRole("link", { name: /moon-5/ }).click();
      await other.getByLabel("Question text").fill("Which revised fact goes here ____?");
      await other.getByRole("button", { name: "Save question" }).click();
      await expect(other.getByText(/revision 2 · unreviewed/)).toBeVisible();
    } finally {
      await other.close();
    }
    await page.getByRole("button", { name: "Check all matching" }).click();
    await expect(page.locator(".result-head [role=status]")).toContainText("Matches changed.");
    await expect(page.getByLabel("Check moon-5")).not.toBeChecked();
  });
});
