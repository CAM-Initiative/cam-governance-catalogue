import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const origin = process.env.HEALTH_ORIGIN || "https://www.cam-initiative.org";
const target = "/observatory/cases/";
const expectedHtml = await readFile(process.env.HEALTH_EXPECTED_HTML, "utf8");
const digest = value => createHash("sha256").update(value).digest("hex");
const url = (path) => new URL(path, origin).href;
if (process.env.HEALTH_EXPECTED_MANIFEST) {
  const manifest = JSON.parse(await readFile(process.env.HEALTH_EXPECTED_MANIFEST, "utf8"));
  for (const [path, expected] of Object.entries(manifest)) {
    const response = await fetch(url(path) + "?health=" + Date.now(), { signal: AbortSignal.timeout(30_000) });
    assert.ok(response.ok, "Published asset unavailable: " + path);
    assert.equal(digest(Buffer.from(await response.arrayBuffer())), expected, "Publication fingerprint mismatch: " + path);
  }
}
const row = ".vigil-case-table-row-link";
const errors = [];
const deadline = 30_000;

async function checkLibrary(page) {
  await page.locator(row).first().waitFor({ state: "visible", timeout: deadline });
  await page.locator('[data-static-publication-fallback="vigil-case-index"]').waitFor({ state: "detached", timeout: deadline });
  assert.ok(await page.locator(row).first().innerText(), "Incident rows must contain content");
}

async function suite(name, engine, options) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(name + ": " + error.message));
    try {
      // Compare actual HTML to the selected deployment commit, not just HTTP 200.
      const response = await page.goto(url(target + "?health=" + Date.now()), { waitUntil: "domcontentloaded" });
      assert.ok(response?.ok(), "Public Case Files route did not return success");
      assert.equal(digest((await response.text()).trim()), digest(expectedHtml.trim()),
        "Deployment identity mismatch: live HTML differs from the selected commit; may be superseded or cached");
      await checkLibrary(page);

      // Check a real multi-role facet and search against visible case records.
      const facet = page.locator(".vigil-dashboard-classification-facet");
      await facet.locator("summary").click();
      const aligned = facet.getByText("Safeguards worked", { exact: true });
      await aligned.click();
      await page.locator(".vigil-dashboard-selection-chip").filter({ hasText: "Safeguards worked" }).waitFor();
      await page.locator(row).first().waitFor({ state: "visible" });
      await facet.getByText("All classifications", { exact: true }).click();
      const taxonomy = page.getByRole("group", { name: "Taxonomy alignment outcome" });
      const notAligned = taxonomy.getByRole("button", { name: "Not aligned", exact: true });
      const alignedMode = taxonomy.getByRole("button", { name: "Aligned", exact: true });
      assert.equal(await notAligned.getAttribute("aria-pressed"), "true");
      await alignedMode.click();
      assert.equal(await alignedMode.getAttribute("aria-pressed"), "true");
      const alignedRank = page.getByRole("list", { name: "Aligned Fidelity Classes" }).getByRole("button").first();
      await alignedRank.waitFor({ state: "visible" });
      const alignedCount = Number(await alignedRank.locator(".vigil-dashboard-failure-count").innerText());
      await alignedRank.click();
      const alignedDialog = page.getByRole("dialog");
      await alignedDialog.waitFor({ state: "visible", timeout: deadline });
      assert.equal(await page.getByRole("button", { name: "Remove fidelity class filter" }).count(), 0, "Opening a definition must not apply a filter");
      await alignedDialog.getByRole("button", { name: "Filter Aligned Case Files", exact: true }).click();
      await alignedDialog.waitFor({ state: "hidden", timeout: deadline });
      await page.locator(".vigil-dashboard-selection-chip").filter({ hasText: /^Aligned: FC-/ }).waitFor();
      await page.locator(".vigil-dashboard-filter-match-count").getByText(`${alignedCount} matching case ${alignedCount === 1 ? "file" : "files"}`, { exact: true }).waitFor();
      await notAligned.click();
      assert.equal(await notAligned.getAttribute("aria-pressed"), "true");
      await page.locator(".vigil-dashboard-selection-chip").filter({ hasText: /^Aligned: FC-/ }).waitFor({ state: "detached" });
      const failureRank = page.getByRole("list", { name: "Not aligned Fidelity Classes" }).getByRole("button").first();
      const failureCount = Number(await failureRank.locator(".vigil-dashboard-failure-count").innerText());
      await failureRank.click();
      const failureDialog = page.getByRole("dialog");
      await failureDialog.waitFor({ state: "visible", timeout: deadline });
      assert.equal(await page.getByRole("button", { name: "Remove fidelity class filter" }).count(), 0, "Changing outcome mode must clear the earlier class filter");
      await failureDialog.getByRole("button", { name: "Filter Not aligned Case Files", exact: true }).click();
      await failureDialog.waitFor({ state: "hidden", timeout: deadline });
      await page.locator(".vigil-dashboard-selection-chip").filter({ hasText: /^Not aligned: FC-/ }).waitFor();
      await page.locator(".vigil-dashboard-filter-match-count").getByText(`${failureCount} matching case ${failureCount === 1 ? "file" : "files"}`, { exact: true }).waitFor();
      await page.getByRole("button", { name: "Remove fidelity class filter" }).click();
      const search = page.getByPlaceholder("Search Case Files…");
      const firstId = await page.locator(row).first().locator(".vigil-case-table-id").innerText();
      await search.fill(firstId);
      await page.locator(row).first().waitFor({ state: "visible" });
      assert.ok((await page.locator(row).first().innerText()).includes(firstId));
      await search.fill("");

      // Direct landing page and client navigation are distinct execution paths.
      await page.goto(url("/"), { waitUntil: "domcontentloaded" });
      await page.locator("main a[href='/observatory/cases/']").filter({visible: true}).first().click();
      await checkLibrary(page);
      await page.goto(url("/"), { waitUntil: "domcontentloaded" });
      if (options.isMobile) {
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        await page.locator("#mobile-site-navigation").getByRole("link", { name: "Case Files", exact: true }).click();
      } else {
        await page.locator(".site-desktop-nav a.site-nav-root[href='/observatory/cases/']").click();
      }
      await checkLibrary(page);
      await page.locator(row).first().click();
      await page.locator(".vigil-case-file-page #case-file-heading").waitFor({ state: "visible", timeout: deadline });
      await page.getByRole("tab", { name: /assessment/i }).first().click();
      await page.locator('[role="tabpanel"]').waitFor({ state: "visible" });
      assert.ok((await page.locator('[role="tabpanel"]').innerText()).trim().length > 20, "Assessment is empty");
      // Exercise actual public destinations, independent of CTA wording or CSS.
      await page.goto(url("/"), { waitUntil: "domcontentloaded" });
      await page.getByRole("link", { name: "Explore the research", exact: true }).waitFor({ state: "visible", timeout: deadline });
      const patterns = page.locator("main #patterns");
      await patterns.locator("a[href='/datasets/sdk/']").waitFor({ state: "visible", timeout: deadline });
      await patterns.getByRole("link", { name: /explore the alignment taxonomy/i }).waitFor({ state: "visible", timeout: deadline });
      await patterns.locator("a[href='/datasets/sdk/']").click();
      await page.waitForURL("**/datasets/sdk/");
      await page.locator("main #workflow").waitFor({ state: "visible", timeout: deadline });
      await page.locator("main #output").waitFor({ state: "visible" });
      for (const suffix of [".zip", ".whl"]) {
        const download = page.locator("main header a[href*='github.com/CAM-Initiative/Vigil/releases/download/'][href$='" + suffix + "']");
        await download.waitFor({ state: "visible", timeout: deadline });
        const href = await download.getAttribute("href");
        const response = await fetch(href, {redirect: "follow"});
        assert.ok(response.ok, "Public SDK asset must be downloadable");
        const bytes = new Uint8Array(await response.arrayBuffer());
        assert.ok(bytes.length > 0 && bytes[0] === 80 && bytes[1] === 75, "SDK asset must be a ZIP-format package");
      }
      await page.getByRole("figure", {name: "SDK assessment workflow"}).waitFor({state:"visible"});
      await page.getByRole("article", {name:"Example assessment"}).waitFor({state:"visible"});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), "SDK guide must fit the viewport");
      // Verify the real SDK controls remain usable in both appearances.
      const themeToggle = page.locator("button.theme-toggle:visible");
      const wasDark = await page.evaluate(() => document.documentElement.dataset.theme === "dark");
      if (!wasDark) await themeToggle.click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      for (const suffix of [".zip", ".whl"]) {
        const link = page.locator("main header a[href$='" + suffix + "']");
        assert.ok(await link.isVisible(), "SDK download must remain visible in dark appearance");
      }
      assert.ok(await page.getByRole("figure", {name:"SDK assessment workflow"}).isVisible());
      assert.ok(await page.getByRole("article", {name:"Example assessment"}).isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), "Dark appearance must fit the viewport");
      if (!wasDark) await themeToggle.click();
      if (options.isMobile) {
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        assert.equal(await page.getByRole("navigation", {name:"Mobile navigation"}).locator("a[href='/engagement/']").count(), 1, "Mobile menu must expose one engagement destination");
        await page.getByRole("button", { name: "Menu", exact: true }).click();
      } else {
        const nav = page.getByRole("navigation", {name:"Primary navigation"});
        assert.equal(await nav.locator("a[href='/engagement/']").count(), 1, "Primary navigation must not duplicate the engagement destination");
      }
      await page.goto(url("/knowledge-base/"), { waitUntil: "domcontentloaded" });
      const knowledgeSdk = page.locator("main #assess-your-own-incidents a[href='/datasets/sdk/']");
      await knowledgeSdk.waitFor({state:"visible",timeout:deadline});
      await knowledgeSdk.click();
      await page.waitForURL("**/datasets/sdk/");
      await page.locator("main header a[href$='.zip']").waitFor({state:"visible",timeout:deadline});
      if (options.isMobile) {
        await page.getByRole("button", {name:"Menu",exact:true}).click();
        await page.getByRole("navigation",{name:"Mobile navigation"}).locator("a[href='/datasets/sdk/']").waitFor({state:"visible"});
        await page.getByRole("button", {name:"Menu",exact:true}).click();
      } else {
        assert.equal(await page.getByRole("navigation",{name:"Primary navigation"}).locator("a[href='/datasets/sdk/']").count(),1,"Guide must have a unique menu destination");
      }
      await page.goto(url("/engagement/"), { waitUntil: "domcontentloaded" });
      const expertise = page.locator("main #topics ul");
      await expertise.waitFor({ state: "visible", timeout: deadline });
      assert.ok(await expertise.locator("li").count(), "Expertise list must not be empty");
      for (const item of await expertise.locator("li").all()) {
        assert.ok(await item.isVisible() && (await item.innerText()).trim(), "Expertise entries must be readable");
      }
      const contacts = page.locator("main header a[href^='mailto:']");
      assert.ok(await contacts.count(), "Engagement must expose a contact action");
      const addresses = await contacts.evaluateAll(links => links.map(link => link.getAttribute("href").split("?")[0].toLowerCase()));
      assert.equal(new Set(addresses).size, addresses.length, "Duplicate primary contact actions");
      if (options.isMobile) {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), "Engagement page must fit the mobile viewport");
      }
      assert.deepEqual(errors, [], "Uncaught browser errors");
    } finally { await context.close(); }

    // Controlled dependency outage: no live or compact registry. The static
    // published records and explicit failure notice must remain usable.
    const degraded = await browser.newContext(options);
    try {
      await degraded.route(/VIGIL\.Incidents\.Index\.json|vigil-registry-fallback\.json/, route => route.abort());
      const page = await degraded.newPage();
      await page.goto(url(target), { waitUntil: "domcontentloaded" });
      const fallback = page.locator('[data-static-publication-fallback="vigil-case-index"]');
      await fallback.locator("[data-vigil-fallback-status]").filter({ hasText: /unavailable|could not|failed/i }).waitFor({ timeout: deadline });
      await fallback.getByRole("heading", { name: "Well, this is awkward." }).waitFor({ state: "visible" });
      await fallback.locator("a[href^='/observatory/cases/VIGIL-INC-']").first().waitFor({ state: "visible" });
      await page.getByRole("link", { name: "Keep basic view" }).click();
      await fallback.locator("[data-vigil-fallback-status]").filter({ hasText: "Basic reading view" }).waitFor();
      assert.equal(await page.locator(row).count(), 0);
      assert.equal(await fallback.locator("[data-vigil-recovery-humour]").isVisible(), false, "Intentional basic reading is not a failure");
      // The SPA route cannot inherit direct-route HTML; it must offer a real
      // document navigation to the basic publication when the registry fails.
      await page.goto(url("/"), { waitUntil: "domcontentloaded" });
      if (options.isMobile) {
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        await page.locator("#mobile-site-navigation").getByRole("link", { name: "Case Files", exact: true }).click();
      } else {
        await page.locator(".site-desktop-nav a.site-nav-root[href='/observatory/cases/']").click();
      }
      await page.getByRole("heading", { name: "Well, this is awkward." }).waitFor({ state: "visible" });
      await page.getByRole("link", { name: "Open basic Case Files" }).click();
      await fallback.locator("a[href^='/observatory/cases/VIGIL-INC-']").first().waitFor({ state: "visible" });
    } finally { await degraded.close(); }
    const noBundle = await browser.newContext(options);
    try {
      await noBundle.route(/\/assets\/index-[^/]+\.js(?:\?|$)/, route => route.abort());
      const page = await noBundle.newPage();
      await page.goto(url(target), { waitUntil: "domcontentloaded" });
      await page.locator("[data-vigil-fallback-status]").filter({ hasText: /unavailable/i }).waitFor({ timeout: deadline });
      await page.getByRole("heading", { name: "Well, this is awkward." }).waitFor({ state: "visible" });
      await page.locator('[data-static-publication-fallback="vigil-case-index"] a[href^="/observatory/cases/VIGIL-INC-"]').first().waitFor({ state: "visible" });
    } finally { await noBundle.close(); }
    console.log(name + ": live navigation, search, classification, assessment and dependency/bundle fallback passed");
  } finally { await browser.close(); }
}

await suite("desktop Chromium", chromium, { viewport: { width: 1440, height: 900 } });
await suite("mobile WebKit", webkit, devices["iPhone 13"]);
