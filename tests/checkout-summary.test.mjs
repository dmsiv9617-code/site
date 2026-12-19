import test from 'node:test';
import assert from 'node:assert/strict';
import {cartFieldLabels, cartCheckoutSummary} from '../src/cart-summary.js';

test('cart translates storefront data and drops empty/redundant fields',()=>{
 assert.deepEqual(cartFieldLabels([
  {key:'model',value:'История нашей семьи'}, {key:'wood',value:'Ореховый'},
  {key:'binding',value:'Дизайнерские болты'}, {key:'extras',value:' '},
  {key:'Гравировка',value:'Семья'}, {key:'leather',value:'Чёрная'}
 ]),['Цвет дерева: Ореховый','Переплёт: Дизайнерские болты','Гравировка: Семья','Кожа: Чёрная']);
 assert.deepEqual(cartFieldLabels([{key:'extras',value:'Подарочная упаковка'},{key:'new-key',value:'Сохранить'}]),['Дополнения: Подарочная упаковка','Сохранить']);
});
test('checkout uses current server cart total and quantity, not constructor estimates',()=>{
 const totals={currency_code:'RUB',currency_minor_unit:2,total_price:'389000'};
 const s=cartCheckoutSummary({items:[{quantity:1}],totals});assert.equal(s.count,1);assert.match(s.total,/3\s*890/);
 assert.equal(cartCheckoutSummary({items:[],totals}),null);
 assert.equal(cartCheckoutSummary({items:[{quantity:1}],totals:{...totals,total_price:''}}),null);
 assert.equal(cartCheckoutSummary({items:[{quantity:3}],totals:{...totals,total_price:'1167000'}}).count,3);
});
