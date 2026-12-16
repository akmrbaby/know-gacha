const {chromium} = require(process.env.MAP_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({locale:'ja-JP', viewport:{width:390,height:844}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(() => {
      const key='knowgacha.progress.v1';
      if (!localStorage.getItem(key)) {
        const ids=['ethnography','surrealism','ccd','dada','bricolage','affordance','photography'];
        const day='2026-01-01';
        localStorage.setItem(key,JSON.stringify({version:3,startedOn:day,initialBonus:6,dayOffset:0,
          openings:ids.map((keywordId,i)=>({keywordId,date:day,openedAt:day+'T12:00:00Z',grant:i?'welcome':'daily'}))}));
      }
    });
    const url=process.env.MAP_TEST_URL || 'http://localhost:8116';
    const button=name=>page.getByRole('button',{name,exact:true});
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('knowgacha.progress.v1')));
    await page.goto(url);
    await button('図鑑を開く').click({timeout:120000});
    const initial=await saved();
    await page.getByTestId('collection-dada').waitFor();
    assert.equal(await page.locator('[data-testid^="collection-"]').count(),6);
    assert.equal(await page.getByTestId('collection-photography').count(),0);
    if(process.env.CARD_SCREENSHOTS) await page.screenshot({path:process.env.CARD_SCREENSHOTS+'/gallery.png'});
    await page.getByRole('textbox').fill('dada');
    await page.getByTestId('collection-dada').click();
    await button('お気に入りに追加').click();
    await button('お気に入りから外す').waitFor();
    await page.goBack();
    await button('お気に入り').click();
    assert.equal(await page.getByRole('textbox').inputValue(),'dada');
    await page.reload();
    await button('図鑑').click();
    await button('お気に入り').click();
    await page.getByTestId('collection-dada').waitFor();
    assert.equal(await page.locator('[data-testid^="collection-"]').count(),1);
    await page.getByTestId('collection-dada').click();
    await button('お気に入りから外す').click();
    await button('お気に入りに追加').waitFor();
    assert.deepEqual((await saved()).openings,initial.openings);
    assert.deepEqual((await saved()).favorites,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS collection, archived exclusion, search and favorites across restart');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
