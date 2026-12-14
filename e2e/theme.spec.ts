import { createRequire } from "node:module";
import path from "node:path";
import { expect, test } from "@playwright/test";

const { PNG } = createRequire(path.resolve("client/package.json"))("pngjs");

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: "dark" });

test("mobile auto-darkening respects the selected palette across reloads and navigation", async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setAutoDarkModeOverride", { enabled: true });

  async function checkTheme(theme: "light" | "dark") {
    const background = theme === "light" ? "f7f3ed" : "171825";
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("radio", { name: theme === "light" ? "Light theme" : "Dark theme" })).toBeChecked();
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", `#${background}`);
    // Auto-darkening can change painted pixels while computed colors still look correct.
    const pixel = await page.screenshot({ clip: { x: 0, y: 0, width: 1, height: 1 } });
    expect(PNG.sync.read(pixel).data.subarray(0, 3).toString("hex")).toBe(background);
  }

  await page.goto("/");
  await checkTheme("dark");
  for (const theme of ["light", "dark"] as const) {
    await page.getByRole("radio", { name: theme === "light" ? "Light theme" : "Dark theme" }).tap();
    await checkTheme(theme);
    await page.reload();
    await checkTheme(theme);
  }
  await page.getByRole("radio", { name: "Light theme" }).tap();
  await page.getByLabel("Player name").fill("Robin");
  await page.getByRole("button", { name: "Choose a game" }).click();
  await expect(page.locator(".game-selection-screen")).toBeVisible();
  await checkTheme("light");
  await expect(page.locator(".game-card").first()).toHaveCSS("background-color", "rgb(255, 253, 249)");

  // The persisted theme must paint even before the application module runs.
  await page.route("**/src/main.ts", route => route.abort());
  await page.reload();
  await expect(page.locator("#app")).toBeEmpty();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(247, 243, 237)");
});
