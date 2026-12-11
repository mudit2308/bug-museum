// Browser tests: open the real museum in Chromium and trigger every bug like a visitor would.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".html": "text/html" };
const BASE = "http://museum.test/";

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

async function open(hash = "", viewport = { width: 1280, height: 860 }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "museum.test") return route.abort();
    const file = join(ROOT, url.pathname === "/" ? "index.html" : url.pathname);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] || "application/octet-stream" });
  });
  await page.goto(BASE + hash);
  return { page, errors };
}

const verdict = (page) => page.locator(".verdict").innerText();

test("the lobby lists all 8 exhibits in three halls", async () => {
  const { page, errors } = await open();
  assert.equal(await page.locator(".frame").count(), 8);
  assert.equal(await page.locator(".wing").count(), 3);
  await page.click('a.frame[href="#/exhibit/ariane-5"]');
  await page.waitForSelector("#ex-title");
  assert.match(await page.locator("#ex-title").innerText(), /Ariane 5/);
  assert.deepEqual(errors, []);
  await page.close();
});

test("every exhibit page has a story, highlighted code, a fix, a lesson and sources", async () => {
  const { page, errors } = await open();
  const ids = await page.$$eval("a.frame", (as) => as.map((a) => a.getAttribute("href")));
  for (const href of ids) {
    await page.goto(BASE + href);
    await page.waitForSelector("#stage > *");
    assert.ok(await page.locator(".prose p").count() >= 3, href);
    assert.ok(await page.locator("pre.code .ln.hl").count() >= 1, href);
    assert.ok(await page.locator(".sources li").count() >= 2, href);
    assert.ok((await page.locator(".fixbox p").innerText()).length > 40, href);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

test("Ariane 5 explodes, Ariane 4 and the protected conversion fly", async () => {
  const { page, errors } = await open("#/exhibit/ariane-5");
  await page.click("#ar-launch");
  await page.waitForFunction(() => /destroyed/i.test(document.querySelector("#ar-verdict").innerText), null, { timeout: 15000 });
  await page.check("#ar-fix");
  await page.click("#ar-launch");
  await page.waitForFunction(() => /Nominal/.test(document.querySelector("#ar-verdict").innerText), null, { timeout: 15000 });
  assert.deepEqual(errors, []);
  await page.close();
});

test("Patriot: tracked after a restart, lost after 100 hours", async () => {
  const { page, errors } = await open("#/exhibit/patriot");
  await page.click("#pt-reboot");
  await page.click("#pt-launch");
  await page.waitForFunction(() => /intercepted/.test(document.querySelector("#pt-verdict").innerText), null, { timeout: 10000 });
  await page.$eval("#pt-hours", (e) => { e.value = 100; e.dispatchEvent(new Event("input")); });
  assert.equal(await page.locator("#pt-shift").innerText(), "687 m");
  await page.click("#pt-launch");
  await page.waitForFunction(() => /Track lost/.test(document.querySelector("#pt-verdict").innerText), null, { timeout: 10000 });
  assert.deepEqual(errors, []);
  await page.close();
});

test("Therac-25: the fast operator overdose, and the interlock that stops it", async () => {
  const { page, errors } = await open("#/exhibit/therac-25");
  await page.click("#tc-auto-fast");
  await page.waitForFunction(() => /overdose/i.test(document.querySelector("#tc-verdict").innerText), null, { timeout: 15000 });
  await page.check("#tc-interlock");
  await page.click("#tc-auto-fast");
  await page.waitForFunction(() => /Saved by hardware/.test(document.querySelector("#tc-verdict").innerText), null, { timeout: 15000 });
  assert.deepEqual(errors, []);
  await page.close();
});

test("Knight Capital: stopping server 8 ends the losses early", async () => {
  const { page, errors } = await open("#/exhibit/knight-capital");
  await page.click("#kn-deploy");
  await page.waitForSelector("#kn-open:not([disabled])", { timeout: 6000 });
  await page.click("#kn-open");
  await page.waitForTimeout(1500);
  await page.click('.srv[data-id="8"]');
  await page.waitForFunction(() => /Stopped after/.test(document.querySelector("#kn-verdict").innerText));
  assert.match(await verdict(page), /less than Knight/);
  assert.deepEqual(errors, []);
  await page.close();
});

test("Gangnam Style: 32-bit wraps negative, 64-bit keeps counting", async () => {
  const { page, errors } = await open("#/exhibit/gangnam-style");
  await page.click('[data-add="1000"]');
  assert.match(await page.locator("#gs-views").innerText(), /^-2,147,482,696$/);
  await page.click('[data-bits="64"]');
  assert.match(await page.locator("#gs-views").innerText(), /^2,147,484,600$/);
  assert.deepEqual(errors, []);
  await page.close();
});

test("left-pad: unpublishing breaks the build, restoring fixes it", async () => {
  const { page, errors } = await open("#/exhibit/left-pad");
  await page.click("#lp-unpublish");
  await page.click("#lp-install");
  assert.match(await page.locator("#lp-term").innerText(), /404 'left-pad' is not in the npm registry/);
  await page.click("#lp-restore");
  assert.match(await page.locator("#lp-term").innerText(), /Build succeeded/);
  await page.fill("#lp-str", "7");
  assert.equal(await page.locator("#lp-out").innerText(), "000007");
  assert.deepEqual(errors, []);
  await page.close();
});

test("2038: the 32-bit clock wraps to 1901", async () => {
  const { page, errors } = await open("#/exhibit/year-2038");
  await page.click("#y-jump");
  await page.waitForFunction(() => /1901/.test(document.querySelector("#y-date").innerText), null, { timeout: 15000 });
  assert.deepEqual(errors, []);
  await page.close();
});

test("no horizontal page scroll on a phone", async () => {
  const { page, errors } = await open("", { width: 390, height: 844 });
  for (const hash of ["", "#/exhibit/ariane-5", "#/exhibit/patriot", "#/exhibit/knight-capital", "#/exhibit/gangnam-style"]) {
    await page.goto(BASE + hash);
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, hash);
  }
  assert.deepEqual(errors, []);
  await page.close();
});
