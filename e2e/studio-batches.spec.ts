import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import path from "node:path";

const { fixture, pack } = require("../studio/test/batchFixture.cjs");
const { createServer: studioApi } = require("../studio/server/index");

test("an editor uploads a batch, independently approves a row and restores its review", async ({ page }) => {
  const workspace = fixture();
  const output = path.join(workspace.root, "ui");
  const api = studioApi(workspace.root).listeners("request")[0];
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
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    workspace.close();
  }
});
