// ============================================================================
// Live-DOM smoke test for the source scrapers (brief 4.1 — "selectors WILL
// need verification against the live DOM"). Loads each source's search page
// with Playwright and reports HTTP status, page title (to spot block/captcha
// pages), and how many elements match the current vs. candidate selectors.
//
// Run: node scripts/scan-smoke.mjs
// This makes real requests to RealCommercial + CommercialRealEstate.
// ============================================================================

import { chromium } from "playwright";

const targets = [
  {
    name: "realcommercial",
    url: "https://www.realcommercial.com.au/for-sale/in-qld/list-1",
    cardSelector: '[data-testid="listing-card"], article',
  },
  {
    name: "commercialrealestate",
    url: "https://www.commercialrealestate.com.au/for-sale/qld/",
    cardSelector: '[data-testid="listing-card"], article, li[data-listing-id]',
  },
];

const browser = await chromium.launch({
  headless: true,
  args: ["--disable-blink-features=AutomationControlled"],
});
const ctx = await browser.newContext({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  locale: "en-AU",
  viewport: { width: 1366, height: 900 },
  extraHTTPHeaders: {
    "Accept-Language": "en-AU,en;q=0.9",
    Accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  },
});

for (const t of targets) {
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(t.url, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    const status = resp ? resp.status() : "?";
    // Give client-rendered listings a moment to hydrate.
    await page.waitForTimeout(4000);
    const title = await page.title();
    const cards = await page.locator(t.cardSelector).count();
    const articles = await page.locator("article").count();
    const propertyAnchors = await page
      .locator('a[href*="/property-"], a[href*="-p"], a[href*="/for-sale/"]')
      .count();
    const blocked =
      /just a moment|attention required|access denied|are you a robot|captcha/i.test(
        title,
      );
    console.log(
      `\n[${t.name}]\n  HTTP ${status}\n  title: "${title}"${blocked ? "  <-- LIKELY BOT BLOCK" : ""}\n  cards(current selector): ${cards}\n  <article>: ${articles}\n  candidate anchors: ${propertyAnchors}`,
    );
  } catch (e) {
    console.log(`\n[${t.name}]\n  ERROR: ${e.message}`);
  } finally {
    await page.close();
  }
}

await browser.close();
console.log("\nSmoke test done.");
