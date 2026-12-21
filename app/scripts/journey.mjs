/**
 * Click-through check of the whole app in a real browser:
 * Home -> player -> one of their games -> a player from the other team -> Compare -> Model,
 * plus the back arrow, tab titles, scroll restoration and prefetch on hover.
 *
 * Needs the app running on http://localhost:8000 with a real database (start-app.bat).
 * Not part of `npm test`, which stays offline.
 *   npm run journey                 # bundled Chromium
 *   BROWSER=msedge npm run journey  # Microsoft Edge (also loads NBA photos)
 */
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:8000";
const browser = await chromium.launch(process.env.BROWSER ? { channel: process.env.BROWSER } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;

function check(ok, what) {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
}
const settle = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
};
const path = () => new URL(page.url()).pathname;
const backArrow = () => page.getByRole("button", { name: "Back" });

try {
  // Home
  await page.goto(BASE);
  await settle();
  check((await page.title()) === "NBA Stat Analyzer", "Home tab title");
  check((await backArrow().count()) === 0, "no back arrow on Home");

  // Home -> a league leader's profile
  await page.locator("main a[href^='/players/']").first().click();
  await settle();
  const firstPlayer = path();
  const name = (await page.locator("main h1").first().innerText()).trim();
  check(/^\/players\/\d+$/.test(firstPlayer), `opened a player (${name})`);
  check((await page.title()).startsWith(name), "player tab title");
  check((await backArrow().count()) === 1, "back arrow on player page");

  // Player -> a recent game
  await page.locator("main ul a[href^='/games/']").first().click();
  await settle();
  check(/^\/games\/\d{10}$/.test(path()), `opened a recent game (${path()})`);
  check((await page.title()).includes(" at "), `game tab title (${await page.title()})`);

  // Back arrow returns to the player
  await backArrow().click();
  await settle();
  check(path() === firstPlayer, "back arrow returns to the player");
  await page.goForward();
  await settle();

  // Game -> a game leader who is not the first player
  const other = page.locator(`main a[href^='/players/']:not([href='${firstPlayer}'])`).first();
  await other.click();
  await settle();
  const secondPlayer = path();
  check(
    /^\/players\/\d+$/.test(secondPlayer) && secondPlayer !== firstPlayer,
    "opened another player from the game",
  );

  // Profile -> Compare
  await page.getByRole("link", { name: "Compare" }).first().click();
  await settle();
  check(path() === "/compare", "Compare opens from the profile");

  // Model via navigation
  await page
    .getByRole("navigation", { name: "Main" })
    .first()
    .getByRole("link", { name: "Model" })
    .click();
  await settle();
  check(path() === "/model" && (await page.title()).startsWith("Model"), "Model page and title");

  // Back arrow without in-app history goes to the section list
  await page.goto(`${BASE}/games`);
  await settle();
  const gameHref = await page.locator("main a[href^='/games/']").first().getAttribute("href");
  const direct = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await direct.goto(`${BASE}${gameHref}`);
  await direct.waitForLoadState("networkidle");
  await direct.getByRole("button", { name: "Back" }).click();
  await direct.waitForLoadState("networkidle");
  check(new URL(direct.url()).pathname === "/games", "back arrow on a direct visit goes to Games");
  await direct.close();

  // Scroll restoration on the Games list
  await page.goto(`${BASE}/games`);
  await settle();
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(300);
  const card = page.locator("main a[href^='/games/']").nth(9);
  await card.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  // Prefetch: resting the pointer on a game starts loading it before the click.
  const id = (await card.getAttribute("href")).split("/").pop();
  const fetched = page.waitForRequest((r) => r.url().includes(`/api/games/${id}/info`), {
    timeout: 3000,
  });
  await card.hover();
  check(
    await fetched.then(
      () => true,
      () => false,
    ),
    "hovering a game prefetches it",
  );
  await card.click();
  await settle();
  await backArrow().click();
  await settle();
  const after = await page.evaluate(() => window.scrollY);
  check(Math.abs(after - y) < 50, `scroll position restored (${y} -> ${after})`);

  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join("; ")}` : ""}`);
} catch (e) {
  console.log("FAIL", e.message);
  failed++;
} finally {
  await browser.close();
}
console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
