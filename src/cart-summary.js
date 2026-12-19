const fieldNames={wood:'Цвет дерева',binding:'Переплёт',leather:'Кожа',motif:'Рисунок',extras:'Дополнения'};
const alreadyLocalized=/[А-Яа-яЁё]/u;

export function cartFieldLabels(fields){
 return (fields||[]).flatMap(({key,value})=>{
  const label=String(key??'').trim(),text=String(value??'').trim();
  if(!text||label.toLowerCase()==='model')return [];
  const name=Object.hasOwn(fieldNames,label)?fieldNames[label]:alreadyLocalized.test(label)?label:'';
  return [name?name+': '+text:text];
 });
}

export function cartCheckoutSummary({items=[],totals}={}){
 const count=items.reduce((sum,item)=>sum+Number(item.quantity||0),0);
 const value=String(totals?.total_price??'');
 if(!count||!/^\d+$/.test(value)||!totals?.currency_code||!Number.isInteger(totals.currency_minor_unit))return null;
 const total=new Intl.NumberFormat('ru-RU',{style:'currency',currency:totals.currency_code}).format(Number(value)/10**totals.currency_minor_unit);
 return {count,total};
}
