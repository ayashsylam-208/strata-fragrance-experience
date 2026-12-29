import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const { editions } = JSON.parse(await readFile("assets-manifest.json", "utf8"));
const url = process.env.LAB_URL || "http://127.0.0.1:3000/asset-lab";
const browser = await chromium.launch({ channel: process.env.LAB_BROWSER || "chrome" });

async function check(width, height, mobile) {
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400) errors.push(response.url());
  });
  const button = name => page.getByRole("button", { name, exact: true });
  const press = async name => {
    await button(name).press("Space");
    await page.waitForSelector('button[aria-label="' + name + '"][aria-pressed=true]', { timeout: 3000 });
  };
  const capture = async name => {
    if (process.argv.includes("--screenshots")) {
      await page.mouse.move(0, 0);
      await page.screenshot({ path: "../docs/screenshots/" + name + ".png", fullPage: true });
    }
  };

  async function verify(items, format = "png") {
    const images = page.locator("figure img");
    assert.equal(await images.count(), items.length);
    for (const [i, item] of items.entries()) {
      const image = images.nth(i);
      await image.evaluate(img => img.decode());
      assert.deepEqual(await image.evaluate(img => [
        new URL(img.currentSrc).pathname, img.naturalWidth, img.naturalHeight,
        getComputedStyle(img).objectFit, img.clientWidth > 0 && img.clientHeight > 0,
      ]), [item[format].url, item.width, item.height, "contain", true]);
      const caption = await page.locator("figcaption").nth(i).innerText();
      assert.ok(caption.includes(item.name) && caption.includes(item.width + " × " + item.height));
      assert.ok(caption.includes((item[format].bytes / 1e6).toFixed(2) + " MB"));
      assert.equal(await page.locator(".serial").nth(i).innerText(), item.id);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }

  assert.equal((await page.goto(url)).status(), 200);
  await page.waitForSelector("figure img");
  await verify(editions);
  const frames = page.locator(".frame");
  const boxes = await frames.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()));
  assert.ok(boxes.every(box => Math.abs(box.width - boxes[0].width) < 1));
  assert.ok(mobile ? boxes[1].top >= boxes[0].bottom : boxes[1].left >= boxes[0].right);
  await capture(mobile ? "mobile" : "desktop");

  await page.keyboard.press("Tab");
  assert.ok(await button("Compare").evaluate(node => node === document.activeElement));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await verify([editions[0]]);
  await button("Previous edition").click();
  await verify([editions[2]]);
  await button("Next edition").press("Enter");
  await verify([editions[0]]);
  await button("Compare").click();

  for (const [i, item] of editions.entries()) {
    await button("Inspect " + item.name).click();
    await verify([item]);
    await button("Compare").click();
    await verify(editions);
    assert.equal(await page.locator(".serial").nth(i).innerText(), item.id);
  }

  for (const [name, color] of Object.entries({
    Mineral: "rgb(132, 147, 138)", Graphite: "rgb(27, 25, 23)",
    Checkerboard: "rgb(255, 255, 255)", Chalk: "rgb(240, 233, 217)",
  })) {
    await press(name);
    assert.ok(await frames.evaluateAll((nodes, [expected, checker]) => nodes.every(node =>
      getComputedStyle(node).backgroundColor === expected &&
      getComputedStyle(node).backgroundImage.includes("conic-gradient") === checker
    ), [color, name === "Checkerboard"]));
    await button("WebP").click();
    await verify(editions, "webp");
    if (name === "Graphite" && !mobile) await capture("graphite-webp");
    if (name === "Checkerboard" && mobile) {
      await button("Inspect Mineral Mist").tap();
      await verify([editions[1]], "webp");
      await capture("mobile-single");
      await button("Compare").tap();
    }
    await button("PNG").press("Enter");
    await verify(editions);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Passed", width, height);
}

try {
  await check(1440, 960, false);
  await check(390, 844, true);
} finally {
  await browser.close();
}
