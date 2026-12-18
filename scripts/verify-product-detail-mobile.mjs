import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
const origin=process.env.WB_TEST_ORIGIN||'http://localhost:5174';
const baseline=process.env.WB_BASELINE_ORIGIN;
for(const url of [origin,baseline].filter(Boolean)) assert.equal(new URL(url).hostname,'localhost');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--no-proxy-server']});
const output='work/mobile-product-detail';await mkdir(output,{recursive:true});
async function open(page,url,model=3){
 await page.goto(url,{waitUntil:'domcontentloaded'});await page.locator('#tab-binding').waitFor();
 await page.evaluate(()=>document.querySelector('#skip-intro')?.click());
 await page.locator('.collection-overview-trigger').evaluate(e=>e.click());
 await page.locator(`[data-overview-model="${model}"]`).click();
 await page.locator('#product-detail[open]').waitFor();
 await page.locator('.gallery-main img').evaluate(img=>img.decode());
 await page.evaluate(()=>document.fonts.ready);
}
async function contained(page,locator){
 return locator.evaluate(e=>{const r=e.getBoundingClientRect();const d=e.closest('dialog').getBoundingClientRect();return r.top>=d.top&&r.left>=d.left&&r.right<=d.right&&r.bottom<=d.bottom&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
}
try{
 for(const [width,height] of [[320,568],[375,667],[393,852],[430,932]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();await open(p,origin);await p.screenshot({path:`${output}/mobile-${width}.png`,animations:'disabled'});const cta=p.getByRole('button',{name:'Настроить альбом',exact:true});
  assert.equal(await cta.count(),1);
  assert.ok(await contained(p,cta),'CTA should be immediately visible at '+width);
  assert.match(await p.locator('.detail-price').innerText(),/3\s*540\s*₽/);
  assert.equal(await p.locator('.detail-desktop-price').first().isVisible(),false);
  assert.equal(await p.locator('[data-gallery-src]').count(),3);
  await p.locator('[data-gallery-src]').nth(1).click();assert.match(await p.locator('.gallery-main img').getAttribute('alt'),/разворота/);
  await p.locator('.gallery-main').click();assert.ok(await p.locator('#image-viewer').evaluate(e=>e.open));await p.keyboard.press('Escape');
  await p.locator('[data-gallery-src]').first().click();
  await p.locator('.detail-content').evaluate(e=>e.scrollTop=e.scrollHeight);
  assert.ok(await contained(p,cta),'CTA must remain visible after scrolling at '+width);
  assert.ok(await contained(p,p.locator('.detail-kit li').last()),'kit must be accessible by scrolling');
  assert.ok(await p.locator('#product-detail').evaluate(e=>e.scrollWidth<=e.clientWidth),'no horizontal clipping');
  await cta.click();assert.equal(await p.locator('#product-detail').evaluate(e=>e.open),false);
  assert.equal(await p.locator('#model').inputValue(),'3');assert.equal(await p.locator('#binding').inputValue(),'bolts');
  assert.equal(await p.locator('#color-name').innerText(),'Ореховый');
  await open(p,origin,0);await p.keyboard.press('Escape');assert.equal(await p.locator('#product-detail').evaluate(e=>e.open),false);
  if(baseline){await open(p,baseline);await p.screenshot({path:`${output}/mobile-baseline-${width}.png`,animations:'disabled'});}
  console.log('PASS mobile product detail',width,height);await ctx.close();
 }
 for(const width of [768,1366,1920]){
  const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const p=await ctx.newPage();await open(p,origin);
  assert.equal(await p.locator('.detail-content').evaluate(e=>getComputedStyle(e).display),'contents');
  assert.equal(await p.locator('.detail-price').isVisible(),false);assert.equal(await p.locator('.detail-kit').isVisible(),false);
  assert.equal(await p.getByRole('button',{name:'Настроить этот альбом →',exact:true}).count(),1);
  const geometry=async page=>page.evaluate(()=>['#product-detail','.cart-heading','.gallery-main','.gallery-thumbnails','.gallery-caption','.specs','.control-hint','#configure-detail'].map(sel=>{const r=document.querySelector('#product-detail '+sel)?.getBoundingClientRect()||document.querySelector(sel).getBoundingClientRect();return [sel,r.x,r.y,r.width,r.height];}));
  const current=await geometry(p);await p.screenshot({path:`${output}/desktop-${width}.png`,animations:'disabled'});
  if(baseline){await open(p,baseline);assert.deepEqual(current,await geometry(p),'desktop dimensions must be unchanged at '+width);await p.screenshot({path:`${output}/desktop-baseline-${width}.png`,animations:'disabled'});}
  console.log('PASS desktop product detail',width,baseline?'(baseline geometry identical)':'');await ctx.close();
 }
}finally{await browser.close();}
