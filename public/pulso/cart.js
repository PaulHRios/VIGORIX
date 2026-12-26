// Shopping marks belong to a specific period and quantity, never to inventory.
// Keep rows stable while checking off a long list on a phone.
const produce = new Set(['apple','avocado','banana','berries','mango','strawberry','broccoli','carrot','cucumber','pepper','potato','spinach','tomato'])
const chilled = new Set(['chicken','salmon','beef','egg','tofu','yogurt','cheese'])
const aisle = id => produce.has(id)?0:chilled.has(id)?1:2
const signature = item => [item.net,item.purchase,item.count].join('/')
const available = n => Number.isFinite(n) && n>=0

export function createCart(ctx, sources) {
  const {t,e,num,date,sheet,toast,icon} = ctx
  const title=()=>t('Lista de compras','Shopping list')
  const sections=()=>[t('Frutas y verduras','Produce'),t('Refrigerados','Refrigerated'),t('Abarrotes','Pantry staples')]
  const totalText=list=>list.length && list.every(s=>available(s.cost))?
    ' · USD $'+num(list.reduce((sum,item)=>sum+item.cost,0),2):''
  const amount=item=>{
    const grams=num(item.purchase,2)+' g'
    return item.count ? num(item.count,0)+' '+t('paq.','pk.')+' · '+grams : grams
  }
  let horizon=7, active=''
  function read(){
    const days=sources.days().slice(0,horizon)
    const range=days.length===1?date(days[0]):date(days[0])+' – '+date(days.at(-1))
    const key=days[0]+'/'+days.at(-1)
    const marks=ctx.d.food.cart?.[key]||{}
    const items=sources.items(days).filter(item=>item.net>0).map(item=>({
      ...item,name:sources.name(item.id),checked:marks[item.id]===signature(item)
    })).sort((a,b)=>a.name.localeCompare(b.name,t('es','en')))
    const groups=sections().map((label,i)=>({label,rows:items.filter(item=>aisle(item.id)===i)})).filter(g=>g.rows.length)
    const incomplete=sources.partial?.(days)
    const partial=incomplete?t('Lista parcial. Hay comidas sin platillo.','Partial list. Some meals have no dish.'):''
    return {key,range,items,groups,partial}
  }
  const statusLabel=items=>{
    const left=items.filter(item=>!item.checked).length
    return left?left+' '+t('por comprar','left to buy'):t('Lista completa','All checked off')
  }
  function status(items){
    const n=items.filter(item=>item.checked).length
    return `<div class="between wrap"><strong role="status">${statusLabel(items)}</strong><small>${n}/${items.length}${totalText(items)}</small></div>
    <progress value="${n}" max="${items.length}" aria-label="${t('Productos marcados','Items checked off')}"></progress>`
  }
  function contents(item){
    const text=e(item.name)
    return `<span class="boxicon" style="width:28px;height:28px;border-radius:9px;border:1px solid var(--accent);${item.checked?'background:var(--accent);color:var(--card)':'background:transparent'}" aria-hidden="true">${item.checked?icon('check'):''}</span>
      <span class="words"><strong>${item.checked?'<s>'+text+'</s>':text}</strong><small>${amount(item)}${available(item.cost)?' · $'+num(item.cost,2):''}</small></span>`
  }
  function render(){
    const {key,range,items,groups,partial}=read()
    active=key
    const lists=groups.map(({label,rows})=>`<section class="card">
      <h3 class="kicker">${label}</h3>
      ${rows.map(item=>`<div class="line" style="margin:0;border-bottom:1px solid var(--edge)">
        <button type="button" class="row" style="flex:1;padding:11px 0;box-shadow:none;border:0" role="checkbox" aria-checked="${item.checked}" data-a="f.cart-check" data-id="${e(item.id)}">${contents(item)}</button>
        <button type="button" class="round" data-a="f.cart-stock" data-id="${e(item.id)}" aria-label="${t('Editar despensa','Edit stock')} · ${e(item.name)}">${icon('pencil')}</button>
      </div>`).join('')}
    </section>`).join('')
    sheet(title(),`<div class="stack" data-cart>
      <div class="tabs">${[1,3,7].map(n=>`<button type="button" data-a="f.cart-days" data-n="${n}" class="${horizon===n?'on':''}" aria-pressed="${horizon===n}">${n} ${n===1?t('día','day'):t('días','days')}</button>`).join('')}</div>
      <div class="between wrap"><b>${e(range)}</b><button type="button" class="link" data-a="f.cart-detail">${t('Ver despensa','Pantry')}</button></div>
      ${partial?`<p class="warn">${partial}</p>`:''}
      ${items.length?`<div class="notice" data-cart-progress>${status(items)}</div>
      <div class="duo">
        <button type="button" class="btn alt" data-a="f.cart-copy">${icon('copy')}${t('Copiar','Copy')}</button>
        <button type="button" class="btn alt" data-a="f.cart-share">${icon('send')}${t('Compartir','Share')}</button>
      </div>
      <small>${t('Solo se comparten los pendientes. Marcar un producto no modifica la despensa.','Only pending items are shared. Checking off an item leaves stock unchanged.')}</small>
      ${lists}
      <small>${t('Los pesos corresponden a la porción comestible en el estado indicado. Descontamos lo que ya tienes y las comidas registradas.','Weights refer to the edible portion in the specified state. We deduct available stock and logged meals.')}</small>`:
      `<p class="notice">${t('Sin compras pendientes para estas fechas.','No items to buy for these dates.')}</p>`}
    </div>`)
  }
  function open(){horizon=7;render()}
  async function mark(list,item,el){
    const food=ctx.d.food
    const marks=Object.fromEntries(list.items.filter(s=>s.id===item.id?!s.checked:s.checked).map(s=>[s.id,signature(s)]))
    const prior=Object.entries(food.cart||{}).filter(([k])=>k!==list.key).slice(-23)
    if(Object.keys(marks).length)prior.push([list.key,marks])
    food.cart=Object.fromEntries(prior)
    await ctx.save()
    const panel=el.closest?.('[data-cart]')
    if(!panel)return render()
    item.checked=!item.checked
    el.setAttribute('aria-checked',String(item.checked))
    el.innerHTML=contents(item)
    panel.querySelector('[data-cart-progress]').innerHTML=status(list.items)
  }
  async function send(list,share){
    if(!list.items.some(item=>!item.checked))return toast(t('Ya marcaste todos los productos.','All items are checked off.'))
    const lines=[title()+' · '+list.range]
    if(list.partial)lines.push(list.partial)
    for(const {label,rows} of list.groups){
      const pending=rows.filter(item=>!item.checked)
      if(pending.length)lines.push('',label,...pending.map(item=>'☐ '+item.name+' · '+amount(item)))
    }
    const text=lines.join('\n')
    const service=globalThis.navigator
    if(share && service?.share){
      try{await service.share({title:title(),text});return}
      catch(error){if(error.name==='AbortError')return}
    }
    try{
      await service.clipboard.writeText(text)
      toast(t('Pendientes copiados.','Pending items copied.'))
    }catch{
      sheet(title(),`<div class="stack"><label>${t('Selecciona el texto para copiarlo','Select text to copy')}<textarea rows="12" readonly>${e(text)}</textarea></label>
        <button class="btn" type="button" data-a="f.cart-back">${t('Volver a la lista','Back to list')}</button></div>`)
    }
  }
  async function action(key,el={}){
    const {id,n}=el.dataset||{}
    if(key==='detail')return sources.detail()
    if(key==='back')return render()
    if(key==='days' && [1,3,7].includes(+n)){horizon=+n;return render()}
    const list=read()
    if(list.key!==active)return render()
    if(key==='copy'||key==='share')return send(list,key==='share')
    const item=list.items.find(row=>row.id===id)
    if(!item)return
    if(key==='stock')return sources.stock(id)
    if(key==='check')return mark(list,item,el)
  }
  return {open,action,submit(){}}
}
