import { expect, test, type Locator, type Page } from "@playwright/test";

type Screen = "filter" | "filtered" | "solo" | "waiting" | "ready" | "archived-player" | "transferred-host" | "offline-host" | "fooled" | "archived-voters" | "nobody";

async function checkVoterCards(section: Locator, viewportWidth: number) {
  // Measure the live card, then exercise larger lists with the production renderer in the same layout.
  const samples = await section.evaluate(async live => {
    const modulePath = "/src/ui/gamePresentation.ts";
    const { createFooledPlayers } = await import(modulePath);
    const names = ["WrenBeyondTheHorizon", "VioletAfterMidnight", "Pip", "Rue", "Robin", "Em", "Rowan"];
    return [1, 2, 7].map(count => {
      const sample = count === 1 ? live : createFooledPlayers(names.slice(0, count), live.firstElementChild!.localName);
      if (sample !== live) live.after(sample);
      try {
        const list = sample.querySelector("ul") as HTMLElement;
        const bounds = list.getBoundingClientRect();
        const cards = Array.from(list.children, card => {
          const box = card.getBoundingClientRect();
          const avatar = card.firstElementChild!.getBoundingClientRect();
          const name = card.lastElementChild!.getBoundingClientRect();
          return {
            top: box.top, width: box.width, padding: getComputedStyle(card).padding,
            avatar: [avatar.width, avatar.height, getComputedStyle(card.firstElementChild!).fontSize],
            fits: box.left >= bounds.left && box.right <= bounds.right + 0.5 && name.right <= box.right && name.left > avatar.right,
            centered: Math.abs(avatar.top + avatar.bottom - name.top - name.bottom) < 1,
          };
        });
        return { count, gap: getComputedStyle(list).gap, width: bounds.width, cards,
          overflow: document.documentElement.scrollWidth > innerWidth };
      } finally {
        if (sample !== live) sample.remove();
      }
    });
  });
  for (const sample of samples) {
    expect(sample.cards).toHaveLength(sample.count);
    expect(sample.gap).toBe("12px");
    expect(sample.overflow).toBe(false);
    for (const card of sample.cards) {
      expect(card.padding).toBe("8px 12px");
      expect(card.avatar).toEqual([36, 36, "13px"]);
      expect(card.centered && card.fits).toBe(true);
      expect(card.width).toBeLessThan(sample.width);
    }
    if (viewportWidth <= 390 && sample.count > 1) {
      expect(sample.cards.at(-1)!.top).toBeGreaterThan(sample.cards[0].top);
    }
  }
}

async function checkCorrectAnswer(card: Locator, expectWrap = false) {
  const layout = await card.evaluate(el => {
    const heading = el.parentElement!.previousElementSibling!;
    const text = document.createRange();
    text.selectNodeContents(heading);
    const title = text.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const answer = el.querySelector(".answer-card-answer")!;
    const body = answer.getBoundingClientRect();
    const vote = el.querySelector(".answer-vote-count")!.getBoundingClientRect();
    const attribution = el.querySelector(".result-detail")!.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      heading: heading.textContent, titleInset: box.right - title.right, headingGap: box.top - title.bottom,
      topGap: body.top - box.top - parseFloat(style.paddingTop) - parseFloat(style.borderTopWidth),
      sameLine: vote.top < body.top + parseFloat(getComputedStyle(answer).lineHeight) && vote.bottom > body.top,
      columnGap: vote.left - body.right, rightInset: box.right - vote.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth),
      attributionGap: attribution.top - Math.max(body.bottom, vote.bottom),
      wrapped: body.height > 1.5 * parseFloat(getComputedStyle(answer).lineHeight),
      fits: el.scrollWidth <= el.clientWidth,
    };
  });
  expect(layout.heading).toBe("Correct Answer");
  expect(Math.abs(layout.titleInset)).toBeLessThan(1);
  expect(layout.headingGap).toBeGreaterThanOrEqual(0);
  expect(layout.headingGap).toBeLessThan(24);
  expect(Math.abs(layout.topGap)).toBeLessThan(1);
  expect(layout.sameLine).toBe(true);
  expect(layout.columnGap).toBeGreaterThan(0);
  expect(Math.abs(layout.rightInset)).toBeLessThan(1);
  expect(layout.attributionGap).toBeGreaterThanOrEqual(0);
  expect(layout.attributionGap).toBeLessThanOrEqual(8);
  expect(layout.fits).toBe(true);
  if (expectWrap) expect(layout.wrapped).toBe(true);
}

async function showLayoutSection(section: Locator) {
  // Expiring reconnect and host-transfer notices replace the whole app shell.
  await expect(section.page().locator(".connection-toast, .player-action-toast")).toHaveCount(0);
  await section.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(section).toBeInViewport({ ratio: 1 });
}

export async function checkRoomLayout(page: Page, screen: Screen) {
  const originalViewport = page.viewportSize();
  const originalTheme = await page.locator("html").getAttribute("data-theme");
  const filter = page.getByRole("button", { name: /^Filter by game/ });
  for (const theme of ["dark", "light"]) {
    await page.getByRole("radio", { name: theme === "dark" ? "Dark theme" : "Light theme" }).check();
    for (const [width, height] of [[320, 740], [390, 844], [768, 1024], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      if (screen === "filter" || screen === "filtered") {
        if (!(await page.locator(".discovery-filter").evaluate(el => (el as HTMLDetailsElement).open))) await filter.click();
        await expect(filter).toHaveAttribute("data-filtered", String(screen === "filtered"));
        const panel = page.getByRole("region", { name: "Filter by game" });
        await expect(panel).toBeInViewport({ ratio: 1 });
        const triggerRect = (await filter.boundingBox())!;
        const panelRect = (await panel.boundingBox())!;
        expect(Math.abs(triggerRect.x + triggerRect.width - panelRect.x - panelRect.width)).toBeLessThan(2);
        expect(panelRect.y).toBeGreaterThanOrEqual(triggerRect.y + triggerRect.height);
      } else if (screen === "fooled" || screen === "nobody" || screen === "archived-voters") {
        const section = page.locator(".fooled-players");
        await showLayoutSection(section);
        if (screen === "nobody") {
          const empty = section.locator(".result-card");
          await expect(empty).toHaveText("Nobody LOL");
          const offset = await empty.evaluate(node => {
            const card = node.getBoundingClientRect();
            const title = node.querySelector("strong")!.getBoundingClientRect();
            return Math.max(Math.abs(title.left + title.right - card.left - card.right),
              Math.abs(title.top + title.bottom - card.top - card.bottom));
          });
          expect(offset).toBeLessThan(2);
        } else {
          await checkVoterCards(section, width);
        }
        const correct = page.locator(".real-answer-card");
        if (screen !== "archived-voters") await checkCorrectAnswer(correct);
        if (screen === "nobody") {
          // Use controlled text for visual comparisons; the real round draws a random question.
          const answer = correct.locator(".answer-card-answer");
          const original = await answer.textContent();
          try {
            for (const [size, sample] of [
              ["short", "earth"],
              ["long", "The answer stretches across several lines while the vote count stays beside its first line. ".repeat(3).trim()],
            ]) {
              await answer.evaluate((node, value) => { node.textContent = value; }, sample);
              await correct.evaluate(node => node.scrollIntoView({ block: "center" }));
              await checkCorrectAnswer(correct, size === "long");
              await page.screenshot({ path: test.info().outputPath(`correct-${size}-${theme}-${width}x${height}.png`) });
            }
          } finally {
            await answer.evaluate((node, value) => { node.textContent = value; }, original);
          }
        }
      } else {
        const roster = page.locator(".lobby-player-panel");
        await showLayoutSection(roster);
        await expect(roster).toHaveCSS("padding", "14px");
        await expect(roster.locator(".player-list")).toHaveCSS("row-gap", "10px");
        const rows = await roster.locator(".player-card").evaluateAll(cards => cards.map(card => {
          const rect = (selector: string) => card.querySelector(selector)!.getBoundingClientRect();
          const avatar = rect(".player-avatar"), identity = rect(".player-card-identity"), badges = rect(".player-card-badges");
          const row = card.getBoundingClientRect();
          const style = getComputedStyle(card);
          const identityFits = Array.from(card.querySelector(".player-card-identity")!.children)
            .every(child => child.getBoundingClientRect().right <= identity.right + 0.5);
          const chips = Array.from(card.querySelector(".player-card-badges")!.children, el => el.getBoundingClientRect());
          const horizontal = chips.every((chip, i) => chip.top === chips[0].top &&
            chip.left >= (i ? chips[i - 1].right + 1 : identity.right + 1) && chip.right <= row.right);
          return { top: row.top, bottom: row.bottom, height: row.height, edges: [row.left, row.right],
            padding: [style.paddingLeft, style.paddingRight], avatar: [avatar.width, avatar.height],
            chipCount: chips.length, horizontal, rightInset: row.right - chips.at(-1)!.right,
            identityFits, avatarGap: identity.left - avatar.right, statusGap: badges.left - identity.right };
        }));
        expect(rows).toHaveLength(screen === "solo" ? 1 : 2);
        for (const [index, row] of rows.entries()) {
          expect(row.height).toBe(64);
          const compact = row.chipCount === 3 && row.edges[1] - row.edges[0] <= 304;
          expect(row.padding).toEqual(compact ? ["4px", "4px"] : ["12px", "12px"]);
          expect(row.avatar).toEqual([40, 40]);
          expect(row.edges).toEqual(rows[0].edges);
          expect(row.horizontal).toBe(true);
          expect(row.rightInset).toBeCloseTo(parseFloat(row.padding[1]) + 1);
          expect(row.identityFits).toBe(true);
          expect(row.avatarGap).toBeGreaterThanOrEqual(0);
          expect(row.statusGap).toBeGreaterThanOrEqual(row.chipCount > 1 ? 4 : 12);
          if (index) expect(row.top - rows[index - 1].bottom).toBe(10);
        }
        await expect(roster.getByText("You", { exact: true })).toHaveCount(0);
        const hostRow = roster.locator(".player-card").filter({ has: page.locator(".host-badge") });
        await expect(hostRow.locator(".player-name + .host-crown-icon:last-child")).toBeVisible();
        if (width === 320) {
          const name = roster.locator(".local-player .player-name");
          await expect(name).toHaveCSS("text-overflow", "ellipsis");
          expect(await name.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
        }
        if (screen === "transferred-host" || screen === "offline-host") {
          await expect(hostRow.locator(".player-card-badges > span")).toHaveText(screen === "offline-host"
            ? ["In-game", "Host", "Disconnected"] : ["In-game", "Host"]);
          if (width === 320) expect(await hostRow.locator(".player-name").evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
        } else {
          const badge = { solo: "Host", ready: "Ready", waiting: "Not ready", "archived-player": "In-game" }[screen];
          await expect(roster.locator(".player-card-badges").getByText(badge, { exact: true })).toBeVisible();
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: test.info().outputPath(`${screen}-${theme}-${width}x${height}.png`), animations: "disabled" });
    }
    if (screen === "filter" || screen === "filtered") await filter.press("Escape");
  }
  if (originalViewport) await page.setViewportSize(originalViewport);
  await page.getByRole("radio", { name: originalTheme === "light" ? "Light theme" : "Dark theme" }).check();
}
