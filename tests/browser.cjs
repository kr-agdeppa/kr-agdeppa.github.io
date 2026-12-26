// Optional browser checks. Run from the repository root with Playwright and axe-core installed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { readFileSync, mkdtempSync, rmSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join, extname } = require('node:path');
const { pathToFileURL } = require('node:url');

function serve(root, files, assets) {
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
    '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf' };
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.slice(1);
    let file = !path || path.endsWith('/') ? path + 'index.html' : path;
    if (!files.has(file) && !assets.has(file)) {
      res.statusCode = 404;
      file = '404.html';
    }
    res.setHeader('Content-Type', types[extname(file)] || 'text/plain');
    res.end(readFileSync(join(root, file)));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function check() {
  const { load } = await import('../scripts/content.mjs');
  const { site, publish } = await import('../scripts/sync.mjs');
  const data = load();
  const fixtures = process.argv.includes('--fixtures');
  const temp = mkdtempSync(join(tmpdir(), 'portfolio-'));
  const root = fixtures ? join(temp, 'site') : '.';
  if (fixtures) {
    const long = 'Quantitative'.repeat(20);
    data.articles.push({id: 'browser-note', slug: 'browser-note', title: long, category: 'Math',
      summary: long, date: '2024-01-01', published: true, content: long, blocks: [
        {code: long, caption: 'Sample'}, {formula: 'σ² = E[(X − μ)²]', caption: 'Variance'},
        {table: [['Name', 'Value'], [long, '1']], caption: 'Values'}]});
    data.education.push({id: 'browser-degree', qualification: long, institution: long});
    data.projects.push({id: 'browser-project', slug: 'browser-project', title: long, category: 'Personal',
      discipline: 'Statistics', summary: long, description: long, featured: false, published: true});
    publish(root, data);
  }
  const { files, assets } = site(data);
  const routes = [...files.keys()].filter(f => f.endsWith('.html')).map(f => '/' + f.replace(/index\.html$/, ''));
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  const server = await serve(root, files, assets);
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const local = await browser.newPage({reducedMotion: 'reduce'});
    await local.goto(pathToFileURL(join(root, 'index.html')).href);
    assert.equal(await local.locator('.portrait').evaluate(e => e.naturalWidth), 720);
    await local.locator('header a[href$="/projects/index.html"]').click();
    await local.locator('.project a').first().click();
    assert.equal(await local.locator('main h1').count(), 1);
    await local.locator('header a').first().click();
    await local.locator('#hero').waitFor();
    await local.close();

    for (const js of [true, false]) {
      const page = await browser.newPage({ javaScriptEnabled: js, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      for (const path of routes) {
        assert.equal((await page.goto(base + path)).status(), 200);
        assert.equal(await page.locator('main h1').count(), 1);
        for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
          await page.setViewportSize({width, height: 850});
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + width);
          assert(await page.locator('header nav a').first().isVisible());
          if (path === '/') {
            assert(await page.locator('.matrix h3,.entry').evaluateAll(els => els.every(e =>
              getComputedStyle(e).borderBlockWidth === '0px')));
            assert(await page.locator('.metrics dt').evaluateAll(els => els.every(e => {
              const number = e.getBoundingClientRect(), label = e.nextElementSibling.getBoundingClientRect();
              return number.bottom <= label.top && number.left === label.left &&
                parseFloat(getComputedStyle(e).fontSize) > parseFloat(getComputedStyle(e.nextElementSibling).fontSize);
            })));
            for (const metrics of await page.locator('.metrics:has(> div:nth-child(2))').all()) {
              const [first, second] = await metrics.locator('dt').evaluateAll(els => els.map(e => e.getBoundingClientRect()));
              assert.equal(first.top === second.top, width >= 768);
              assert(Math.abs(first.width - second.width) < 1);
            }
            const cols = await page.locator('.matrix').evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
            assert.equal(cols, width >= 1024 ? 4 : width >= 576 ? 2 : 1);
            if (js) assert.equal(await page.locator('.waves path').count(), 66);
          }
          if (js && [320, 1440].includes(width)) {
            if (width === 320) await page.addScriptTag({path: require.resolve('axe-core/axe.min.js')});
            const issues = await page.evaluate(async () => (await axe.run()).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
            assert.deepEqual(issues, []);
          }
        }
      }
      await page.setViewportSize({width: 320, height: 800});
      await page.goto(base);
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('.skip:focus').count(), 1);
      await page.keyboard.press('Enter');
      await page.waitForURL(base + '/#main');
      await page.goto(base + '/projects/');
      await page.locator('.project a').first().focus();
      await page.keyboard.press('Enter');
      await page.waitForURL('**/projects/*/');
      await page.goBack();
      await page.waitForURL(base + '/projects/');
      await page.goForward();
      await page.waitForURL('**/projects/*/');
      assert.equal((await page.goto(base + '/missing/path/')).status(), 404);
      assert.equal(await page.locator('main h1').innerText(), 'Page not found');
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log(routes.length, 'pages passed at seven widths, JS on/off, local files, keyboard, history, 404 and axe');
  } finally {
    server.close();
    await browser.close();
    rmSync(temp, {recursive: true, force: true});
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
