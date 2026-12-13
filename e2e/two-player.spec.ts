import { expect, test, type Page } from "@playwright/test";

import { checkRoomLayout } from "./room-layout";

const hostName = "VioletAfterMidnight";
const guestName = "WrenBeyondTheHorizon";

async function viewResults(page: Page, heading: string) {
  // A fresh document can show personal round feedback over the results again.
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  const dismiss = page.locator(".round-feedback-continue");
  if (await dismiss.isVisible()) await dismiss.click();
  await expect(dismiss).toBeHidden();
}

async function playRound(host: Page, guest: Page, round: number, guestId: string) {
  const pages = [host, guest];
  const bluffs = [`copper lantern ${round}`, `velvet comet ${round}`];
  for (const page of [guest, host]) {
    await expect(page.getByText(`Round ${round} of 5`, { exact: true })).toBeVisible();
    await page.getByLabel("Your answer").fill(bluffs[page === host ? 0 : 1]);
    await page.locator(".submission-form").getByRole("button", { name: "Submit" }).click();
    if (page === guest && round === 2) {
      const submitted = host.locator(".submission-player-list li").filter({
        has: host.getByRole("img", { name: "Submitted", exact: true }),
      });
      await expect(submitted).toHaveAttribute("data-player-id", guestId);
      await expect(submitted).toContainText(guestName);
    }
  }
  for (const [index, page] of pages.entries()) {
    const answer = round === 2 && page === guest
      ? page.locator(".vote-option").filter({ hasNotText: bluffs[0] }).locator("input:enabled").first()
      : page.getByRole("radio", { name: bluffs[1 - index], exact: true });
    const submit = page.locator(".vote-form").getByRole("button", { name: "Submit" });
    if (round === 1) {
      const own = page.getByRole("radio", { name: bluffs[index], exact: true });
      await expect(own).toBeDisabled();
      const styles = await page.locator(".vote-option").evaluateAll(cards => cards.map(card =>
        [card, card.querySelector("input")!].map(node => {
          const style = getComputedStyle(node);
          return [style.color, style.backgroundColor, style.border, style.borderRadius, style.padding, style.font, style.opacity];
        })));
      expect(styles.every(style => JSON.stringify(style) === JSON.stringify(styles[0]))).toBe(true);
      // Send a real pointer click even though Playwright recognizes the disabled label.
      await own.locator("..").click({ force: true });
      await expect(own).not.toBeChecked();
      await expect(submit).toBeDisabled();
    }
    await answer.check();
    if (round === 1) {
      await answer.click();
      await expect(answer).not.toBeChecked();
      await expect(submit).toBeDisabled();
      await answer.press("Space");
      await expect(answer).toBeChecked();
    }
    await submit.click();
  }
  for (const page of pages) {
    await viewResults(page, round === 5 ? "Final leaderboard" : "Current leaderboard");
  }
}

async function standings(page: Page) {
  const rows = page.locator(".final-leaderboard .standing-card");
  await expect(rows).toHaveCount(2);
  return rows.evaluateAll(items => items.map(item => ({
    id: item.getAttribute("data-player-id"),
    rank: item.querySelector(".standing-rank")?.textContent,
    name: item.querySelector(".standing-name")?.textContent,
    score: item.querySelector(".standing-score")?.textContent,
  })));
}

test("a connected guest can rejoin after leaving or removal and receives the room's ban decision", async ({ page: host, browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  try {
    const guest = await context.newPage();
    await host.goto("/");
    await host.getByLabel("Player name").fill("Robin");
    await host.getByRole("button", { name: "Choose a game" }).click();
    const card = host.locator('.game-card[data-game-id="fact-or-cap"]');
    const select = card.getByRole("button", { name: "Select game" });
    await expect(card).toBeVisible();
    if (await select.isVisible()) await select.click();
    await host.getByRole("button", { name: "Create room" }).click();
    const code = await host.locator(".room-code-chip-value").innerText();
    await guest.goto("/");
    await guest.getByLabel("Player name").fill("Wren");
    const join = async () => {
      await guest.getByLabel("Room code").fill(code);
      await guest.getByRole("button", { name: "Join room", exact: true }).click();
    };
    await join();
    const self = guest.locator(".local-player");
    await expect(self.locator(".player-card-identity")).toHaveText("Wren");
    const id = await self.getAttribute("data-player-id");
    if (!id) throw new Error("Guest roster entry is missing its identity");
    const leave = guest.getByRole("button", { name: "Leave room", exact: true });
    await leave.click();
    const leaveDialog = guest.getByRole("dialog", { name: "Leave this room?" });
    await expect(leaveDialog.getByRole("button", { name: "Stay" })).toBeFocused();
    await leaveDialog.press("Escape");
    await expect(leave).toBeFocused();
    await expect(self).toHaveAttribute("data-player-id", id);
    await leave.click();
    await leaveDialog.getByRole("button", { name: "Leave room" }).click();
    await join();
    await expect(self).toHaveAttribute("data-player-id", id);

    const guestCard = host.locator(".player-card").filter({ hasText: "Wren" });
    await guestCard.click();
    await host.getByRole("button", { name: "Remove from room" }).click();
    await host.getByRole("button", { name: "Remove player" }).click();
    await expect(guestCard).toHaveCount(0);
    await expect(guest.getByLabel("Room code")).toBeVisible();
    await host.getByRole("button", { name: "Lock room", exact: true }).click();
    await expect(host.getByRole("button", { name: "Unlock room" })).toBeVisible();
    await join();
    await expect(guest.getByRole("alert")).toHaveText("This room is locked.");
    await expect(guest.locator(".lobby-screen")).toHaveCount(0);
    await host.getByRole("button", { name: "Unlock room" }).click();
    await expect(host.getByRole("button", { name: "Lock room", exact: true })).toBeVisible();
    await join();
    await expect(self).toHaveAttribute("data-player-id", id);

    await guestCard.click();
    await host.getByRole("button", { name: "Ban from room" }).click();
    const banDialog = host.getByRole("dialog", { name: "Ban this player?" });
    await banDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(guestCard).toBeFocused();
    await expect(self).toHaveAttribute("data-player-id", id);
    await guestCard.click();
    await host.getByRole("button", { name: "Ban from room" }).click();
    await banDialog.getByRole("button", { name: "Ban player" }).click();
    await join();
    await expect(guest.getByRole("alert")).toHaveText("You cannot rejoin this room.");
    await expect(guestCard).toHaveCount(0);

    await guest.reload();
    await guest.getByLabel("Player name").fill("Wren");
    await join();
    await expect(guest.getByRole("alert")).toHaveText("You cannot rejoin this room.");
    await expect(guestCard).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("two guests finish a match and restore live and archived results", async ({ page: host, browser, baseURL }) => {
  const guestContext = await browser.newContext({ baseURL });
  try {
    const guest = await guestContext.newPage();
    await host.goto("/");
    await host.getByLabel("Player name").fill(hostName);
    await host.getByRole("button", { name: "Choose a game" }).click();
    const card = host.locator(".game-card").filter({ has: host.getByRole("heading", { name: "Fact or Cap", exact: true }) });
    const select = card.getByRole("button", { name: "Select game" });
    await expect(card).toBeVisible();
    if (await select.isVisible()) await select.click();
    await host.getByRole("button", { name: "Create room" }).click();
    const code = await host.locator(".room-code-chip-value").innerText();
    expect(code).toMatch(/^[A-Z]{4}$/);
    await checkRoomLayout(host, "solo");

    await guest.goto("/");
    await guest.getByLabel("Player name").fill(guestName);
    await guest.getByLabel("Room code").fill(code);
    await guest.getByRole("button", { name: "Join room" }).click();
    for (const page of [host, guest]) {
      await expect(page.locator(".room-code-chip-value")).toHaveText(code);
      await expect(page.locator(".player-card .player-name")).toHaveText([hostName, guestName]);
    }
    const localGuest = guest.locator(".player-card.local-player");
    await expect(localGuest).toContainText(guestName);
    const guestId = await localGuest.getAttribute("data-player-id");
    if (!guestId) throw new Error("Guest lobby card is missing its player ID");
    await checkRoomLayout(guest, "waiting");
    await guest.getByRole("button", { name: "Ready", exact: true }).click();
    await expect(host.locator(".player-card .ready-badge")).toHaveText("Ready");
    await checkRoomLayout(host, "ready");
    await host.getByRole("button", { name: "Start game" }).click();
    await playRound(host, guest, 1, guestId);
    await expect(host.locator(".fooled-players li > span:last-child")).toHaveText([guestName]);
    await expect(guest.locator(".fooled-players li > span:last-child")).toHaveText([hostName]);

    await checkRoomLayout(host, "fooled");
    await guest.reload();
    await expect(guest.locator(".game-spectator-notice")).toBeVisible();
    await viewResults(guest, "Current leaderboard");
    await expect(guest.locator(".standing-card").filter({ hasText: guestName })).toHaveAttribute("data-player-id", guestId);
    await host.getByRole("button", { name: "Continue", exact: true }).click();
    for (let round = 2; round <= 5; round++) {
      await playRound(host, guest, round, guestId);
      if (round === 2) await checkRoomLayout(host, "nobody");
      if (round < 5) {
        for (const page of [host, guest]) {
          await page.getByRole("button", { name: "Continue", exact: true }).click();
        }
      }
    }

    const final = await standings(guest);
    expect(final.map(row => row.name).sort()).toEqual([hostName, guestName]);
    for (const row of final) expect(row.score).toMatch(/^-?\d+ points?$/);
    expect(await standings(host)).toEqual(final);
    const assertHostLobby = async () => {
      await expect(host.locator(".room-code-chip-value")).toHaveText(code);
      await expect(host.getByRole("button", { name: "Start game" })).toBeVisible();
    };
    await host.getByRole("button", { name: "Return to lobby", exact: true }).click();
    await assertHostLobby();
    await checkRoomLayout(host, "archived-player");
    await guest.reload();
    await viewResults(guest, "Final leaderboard");
    await expect(guest.getByRole("button", { name: "Return to Lobby", exact: true })).toBeEnabled();
    expect(await standings(guest)).toEqual(final);
    await guest.getByRole("button", { name: "All Round Results", exact: true }).click();
    await expect(guest.getByRole("button", { name: "Next round" })).toBeDisabled();
    await guest.getByRole("button", { name: "Previous round" }).click();
    await expect(guest.locator(".history-round-label")).toHaveText("Round 4 of 5");
    await expect(guest.locator(".fooled-players li")).toContainText(hostName);
    await checkRoomLayout(guest, "archived-voters");
    await assertHostLobby();
    await host.locator(".player-card").filter({ hasText: guestName }).click();
    await host.getByRole("button", { name: `Make ${guestName} host` }).click();
    await host.getByRole("button", { name: "Transfer host" }).click();
    await expect(guest.getByRole("heading", { name: "Final leaderboard" })).toBeVisible();
    await checkRoomLayout(host, "transferred-host");
    await guest.close();
    await expect(host.locator(".disconnected-badge")).toBeVisible();
    await checkRoomLayout(host, "offline-host");
  } finally {
    await guestContext.close();
  }
});

test("a public room keeps its duplicate-name error inline and accepts a corrected name", async ({ page: guest, browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  try {
    const host = await context.newPage();
    await host.goto("/");
    await host.getByLabel("Player name").fill("Robin");
    await host.getByRole("button", { name: "Choose a game" }).click();
    await host.locator('.game-card[data-game-id="fact-or-cap"] .game-card-action').click();
    await host.getByRole("button", { name: "Create room" }).click();
    const code = await host.locator(".room-code-chip-value").innerText();
    await host.locator(".room-visibility-pill").click();
    await host.getByRole("menuitem", { name: "Make public" }).click();

    await guest.goto("/");
    await guest.getByRole("button", { name: "Browse public rooms" }).click();
    const card = guest.locator(".public-room-card").filter({ hasText: "Robin's room" });
    const join = card.getByRole("button", { name: "Join", exact: true });
    await join.click();
    const name = card.getByLabel("Player name");
    const submit = card.getByRole("button", { name: "Join room", exact: true });
    const error = card.getByRole("alert");
    await submit.click();
    await expect(error).toHaveText("Enter a player name between 1 and 20 characters.");
    await name.fill("rOBin");
    await submit.click();
    await expect(error).toHaveText("That name is already used in this room. Choose another name.");
    await expect(name).toHaveAccessibleDescription(await error.innerText());
    await expect(name).toHaveValue("rOBin");
    await expect(name).toBeFocused();
    await expect(join).toHaveAttribute("aria-expanded", "true");
    await expect(guest.locator(".public-rooms-screen > [role=alert]")).toHaveCount(0);
    await expect(host.locator(".player-card")).toHaveCount(1);

    await name.fill("W");
    await expect(error).toHaveCount(0);
    await expect(name).not.toHaveAttribute("aria-invalid", "true");
    await name.pressSequentially("ren");
    await expect(join).toHaveAttribute("aria-expanded", "true");
    await submit.click();
    await expect(guest.locator(".room-code-chip-value")).toHaveText(code);
    await expect(guest.locator(".local-player .player-name")).toHaveText("Wren");
    await expect(host.locator(".player-card .player-name")).toHaveText(["Robin", "Wren"]);

    await guest.getByRole("button", { name: "Leave room", exact: true }).click();
    await guest.getByRole("dialog").getByRole("button", { name: "Leave room" }).click();
    await guest.getByRole("button", { name: "Browse public rooms" }).click();
    await join.click();
    await expect(guest.locator(".local-player .player-name")).toHaveText("Wren");
  } finally {
    await context.close();
  }
});

test("public discovery keeps its selected game through a refresh", async ({ page, browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  try {
    const host = await context.newPage();
    await host.goto("/");
    await host.getByLabel("Player name").fill("VioletAfterMidnight");
    await host.getByRole("button", { name: "Choose a game" }).click();
    await host.locator('.game-card[data-game-id="fact-or-cap"] .game-card-action').click();
    await host.getByRole("button", { name: "Create room" }).click();
    await host.locator(".room-visibility-pill").click();
    await host.getByRole("menuitem", { name: "Make public" }).click();
    await page.goto("/");
    await page.setViewportSize({ width: 320, height: 740 });
    const theme = page.getByRole("group", { name: "Color theme" });
    const nextTheme = (await page.locator("html").getAttribute("data-theme")) === "dark" ? "light" : "dark";
    await theme.getByRole("radio", { checked: true }).press("ArrowRight");
    await expect(theme.getByRole("radio", { checked: true })).toBeFocused();
    await expect(page.locator("html")).toHaveAttribute("data-theme", nextTheme);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", nextTheme);
    await expect(page.getByRole("status", { name: "Connection connected" })).toHaveText("");
    await page.getByRole("button", { name: "Browse public rooms" }).click();
    const trigger = page.getByRole("button", { name: /^Filter by game/ });
    const panel = page.getByRole("region", { name: "Filter by game" });
    const box = (game: string) => panel.getByRole("checkbox", { name: game, exact: true });
    const apply = panel.getByRole("button", { name: "Apply" });
    const clear = panel.getByRole("button", { name: "Clear" });
    const room = page.locator(".public-room-card").filter({ hasText: "VioletAfterMidnight" });
    await expect(room).toBeVisible();
    await checkRoomLayout(page, "filter");
    await trigger.press("Enter");
    await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(3);
    await box("Fact or Cap").uncheck();
    await expect(room).toBeVisible();
    await box("Fact or Cap").press("Escape");
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(box("Fact or Cap")).toBeChecked();
    await box("Fact or Cap").uncheck();
    await page.getByRole("heading", { name: "Find a table" }).click();
    await expect(panel).toBeHidden();
    await trigger.click();
    await expect(box("Fact or Cap")).toBeChecked();
    await box("Fact or Cap").uncheck();
    await apply.click();
    await expect(trigger).toHaveAccessibleName("Filter by game (2 selected)");
    await expect(room).toHaveCount(0);
    await expect(page.getByText(/No open rooms match your game filter/)).toBeVisible();
    const refresh = page.getByRole("button", { name: "Refresh public rooms" });
    await refresh.click();
    await expect(refresh).toBeEnabled();
    await expect(room).toHaveCount(0);
    await expect(trigger).toHaveAccessibleName("Filter by game (2 selected)");
    await checkRoomLayout(page, "filtered");
    await page.reload();
    await page.getByRole("button", { name: "Browse public rooms" }).click();
    await trigger.click();
    await expect(box("Fact or Cap")).not.toBeChecked();
    await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(2);
    await box("Bruh WTF").uncheck();
    await host.getByRole("button", { name: "Switch game" }).click();
    await host.locator('.game-card[data-game-id="fact-or-cap-anime"] .game-card-action').click();
    await expect(room).toHaveAttribute("data-game-id", "fact-or-cap-anime");
    await expect(panel).toBeVisible();
    await expect(box("Bruh WTF")).not.toBeChecked();
    await apply.click();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAccessibleName("Filter by game (1 selected)");
    await host.getByRole("button", { name: "Switch game" }).click();
    await host.locator('.game-card[data-game-id="bruh-wtf"] .game-card-action').click();
    await expect(room).toHaveCount(0);
    await trigger.click();
    await box("Fact or Cap (Anime)").uncheck();
    await apply.click();
    await expect(page.getByText(/No games selected/)).toBeVisible();
    await trigger.click();
    await clear.click();
    await expect(panel.getByRole("checkbox", { checked: true })).toHaveCount(3);
    await expect(room).toHaveCount(0);
    await apply.click();
    await expect(room).toHaveAttribute("data-game-id", "bruh-wtf");
    await expect(trigger).toHaveAccessibleName("Filter by game");
  } finally {
    await context.close();
  }
});
