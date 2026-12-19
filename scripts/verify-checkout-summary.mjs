import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {albumIds} from '../src/commerce.js';
const origin='http://localhost:5176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--no-proxy-server']});
const prices={currency_code:'RUB',currency_minor_unit:2,price:'389000'};
const options={model:albumIds,motif:albumIds,wood:['natural','walnut','black','copper'],leather:['black','brown'],binding:['bolts','woven'],extras:['box','corners','markers','stickers','metric','pages']};
const product={id:6,name:'История нашей семьи',description:'Test fixture',price:'3540',currency:'RUB',purchasable:true,images:[],checkoutUrl:origin+'/checkout/',products:albumIds.map((model,i)=>({model,id:i+1,price:'3540',purchasable:true})),options:Object.fromEntries(Object.entries(options).map(([k,v])=>[k,Object.fromEntries(v.map(x=>[x,x]))])),extraPrices:{box:350},orderCheckout:{version:1,privacyUrl:origin+'/privacy/',consentUrl:origin+'/consent/',messengers:[{id:'telegram',url:'https://t.me/woodbase_test'}]}};
const item={key:'fixture-item',name:'История нашей семьи',quantity:1,prices,totals:{line_total:'389000'},item_data:[{key:'model',value:'История нашей семьи'},{key:'wood',value:'Ореховый'},{key:'binding',value:'Дизайнерские болты'},{key:'extras',value:'Подарочная упаковка'},{key:'leather',value:'Чёрная'},{key:'empty',value:''}]};
await mkdir('work/checkout-summary',{recursive:true});
try{
 for(const [width,height] of [[375,667],[393,852],[1366,900]]){
  const c=await browser.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'}),p=await c.newPage();
  let qty=1,posts=0;const failures=[];p.on('pageerror',e=>failures.push(e.message));
  // No network access beyond a local server; mock every commerce interaction.
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url()),path=url.pathname;
   if(url.origin!==origin)return r.abort();
   if(!path.startsWith('/wp-json/'))return r.continue();
   if(path.endsWith('/orders')||path.endsWith('/orders/recover')){posts++;return r.fulfill({status:400,json:{}});}
   if(path.endsWith('/product'))return r.fulfill({json:product});
   if(path.endsWith('/session'))return r.fulfill({json:{nonce:'fake-nonce'}});
   if(path.endsWith('/update-item'))qty=r.request().postDataJSON().quantity;
   return r.fulfill({json:{items:[{...item,quantity:qty,totals:{line_total:String(qty*389000)}}],totals:{...prices,total_price:String(qty*389000)}},headers:{'Cart-Token':'fixture'}});
  });
  await p.goto(origin+'/#constructor',{waitUntil:'domcontentloaded'});
  await p.evaluate(()=>document.querySelector('#skip-intro')?.click());
  await p.waitForFunction(()=>document.querySelector('#cart-count').textContent==='1');
  await p.locator('#open-cart').click();
  let cta=p.getByRole('button',{name:'Перейти к заявке',exact:true});await cta.waitFor();
  assert.match(await p.locator('#cart-items').innerText(),/Цвет дерева: Ореховый/);
  assert.match(await p.locator('#cart-items').innerText(),/Переплёт: Дизайнерские болты/);
  assert.doesNotMatch(await p.locator('#cart-items').innerText(),/wood:|model:|binding:|extras:|empty:/);
  await cta.click();const form=p.locator('#order-checkout');
  assert.match(await form.locator('.order-summary').innerText(),/без доставки[\s\S]*3\s*890/);
  assert.ok(await form.getByRole('button',{name:'Отправить заявку',exact:true}).isVisible());
  assert.equal(await form.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
  assert.equal(await p.locator('.order-summary').evaluate(e=>e.getBoundingClientRect().right<=innerWidth),true);
  await p.screenshot({path:'work/checkout-summary/form-'+width+'.png'});
  await form.getByRole('button',{name:'Закрыть оформление',exact:true}).click();
  let quantity=p.locator('#cart-items input[type=number]');await quantity.fill('2');await quantity.press('Tab');
  await p.waitForFunction(()=>document.querySelector('#cart-count').textContent==='2');
  await cta.click();assert.match(await form.locator('.order-summary').innerText(),/7\s*780/);
  await form.getByRole('radio',{name:/Написать в мессенджер/}).check();
  assert.ok(await form.getByRole('button',{name:'Подготовить заказ для отправки',exact:true}).isVisible());
  assert.equal(posts,0,'opening and changing form options never submits an order');
  assert.deepEqual(failures,[]);
  console.log('PASS',width+'×'+height,'localized cart, live server total, updated quantity, checkout form without order');
  await c.close();
 }
}finally{await browser.close();}
