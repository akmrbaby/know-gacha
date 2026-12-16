const assert = require('node:assert/strict');
const { chromium } = require(process.env.MAP_PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.MAP_TEST_URL || 'http://127.0.0.1:8116';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const en of [false, true]) {
      const page = await browser.newPage({
        locale: en ? 'en-US' : 'ja-JP',
        viewport: en ? { width: 320, height: 568 } : { width: 390, height: 844 },
        reducedMotion: en ? 'no-preference' : 'reduce',
        colorScheme: en ? 'dark' : 'light',
      });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { Math.random = () => 0; });
      const button = name => page.getByRole('button', { name, exact: true });
      const card = page.getByTestId('map-preview').getByTestId('knowledge-card');
      const link = page.getByTestId('new-discovery');
      const shot = async name => {
        if (process.env.CARD_SCREENSHOTS) await page.screenshot({ path: process.env.CARD_SCREENSHOTS + '/' + name + (en ? '-en' : '-ja') + '.png' });
      };
      await page.goto(url);
      const first = button(en ? 'Open your first discovery' : '最初のガチャをひく');
      await first.waitFor({ timeout: 120000 });
      await page.getByTestId('launch-intro').waitFor({ state: 'hidden' });
      await shot('intro');
      await first.click();
      await card.waitFor();
      await page.waitForTimeout(600);
      assert.match(await card.innerText(), /No.001/);
      assert.equal(await link.count(), 0);
      await shot('first');
      await button(en ? 'Read' : '読む').click();
      const before = await page.evaluate(() => localStorage.getItem('knowgacha.progress.v1'));
      await button(en ? 'Preview share card' : '共有カードを見る').click();
      const download = page.waitForEvent('download');
      await button(en ? 'Save image' : '画像を保存').click();
      const png = await download;
      const data = require('node:fs').readFileSync(await png.path());
      assert.equal(data.readUInt32BE(16), 1080);
      assert.equal(data.readUInt32BE(20), 1350);
      if (process.env.CARD_SCREENSHOTS) await png.saveAs(process.env.CARD_SCREENSHOTS + '/share-' + (en ? 'en' : 'ja') + '.png');
      await button(en ? 'Close preview' : 'プレビューを閉じる').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('knowgacha.progress.v1')), before);
      await button(en ? 'Open Gacha (2 left)' : 'ガチャをひく（あと2回）').click();
      await link.waitFor();
      await page.waitForTimeout(600);
      assert.match(await card.innerText(), /No.004/);
      assert.match(await link.innerText(), en ? /through Light/i : /「光」を通じて/);
      await shot('connection');
      await link.click();
      await page.getByTestId('discovery-detail').first().waitFor();
      assert.equal(await link.getAttribute('aria-expanded'), 'true');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await button(en ? 'Read' : '読む').click();
      await button(en ? 'View on Map' : 'Mapで見る').click();
      await card.waitFor();
      assert.equal(await link.count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS linked cards, details, article draw, no replay, Japanese and small dark English');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
