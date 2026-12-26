// Runs against the committed static app in a fresh, local-only browser context.
// CI: npm install --no-save playwright && npx playwright install --with-deps chromium webkit
// Run: node tests/browser.mjs [chromium|webkit]
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'

const { chromium, webkit } = createRequire(import.meta.url)('playwright')
const engines = {chromium,webkit}
const targets = process.argv.length > 2 ? process.argv.slice(2) : ['chromium','webkit']
assert.ok(targets.every(k=>Object.hasOwn(engines,k)), 'Expected chromium or webkit')
const base = '/VIGORIX/pulso/'
const dir = new URL('../public/pulso/',import.meta.url)
const types = {
  html:'text/html', js:'text/javascript', css:'text/css', webmanifest:'application/manifest+json',
  svg:'image/svg+xml', png:'image/png', json:'application/json', txt:'text/plain'
}

const server = createServer(async (req,res)=>{
  try {
    const path=new URL(req.url,'http://127.0.0.1').pathname
    const name=path===base?'index.html':path.slice(base.length)
    const type=types[name.split('.').at(-1)]
    if (req.method!=='GET' || !path.startsWith(base) || !/^[\w.-]+$/.test(name) || !type) {
      res.writeHead(404).end()
      return
    }
    const file=await readFile(new URL(name,dir))
    res.writeHead(200,{'Content-Type':type+(type.startsWith('text/')?'; charset=utf-8':''),'Cache-Control':'no-cache'})
    res.end(file)
  } catch {
    res.writeHead(404).end()
  }
})
async function check(browser,origin,width) {
  const context=await browser.newContext({
    viewport:{width,height:812}, locale:width===375?'es-MX':'en-US',
    timezoneId:'America/Denver', reducedMotion:'reduce', hasTouch:width===375
  })
  try {
    const page=await context.newPage()
    const failures=[]
    page.setDefaultTimeout(15000)
    page.on('pageerror',err=>failures.push(err.message))
    page.on('response',res=>{
      if(res.status()>=400 && res.url().startsWith(origin+base))failures.push(res.status()+' '+new URL(res.url()).pathname)
    })
    await context.route('**/*',route=>{
      const u=new URL(route.request().url())
      if(u.origin!==origin){
        failures.push('Unexpected network origin '+u.origin)
        return route.abort()
      }
      return route.continue()
    })
    const action=(key,root=page)=>root.locator(`[data-a="${key}"]`)
    const form=key=>page.locator(`form[data-f="${key}"]`)
    const input=(key,name)=>form(key).locator(`input[name="${name}"]`)
    const save=key=>form(key).locator('button[type="submit"]:not([value="temporary"])').click()
    const dialog=page.locator('#sheet')
    const nav=page.locator('#nav')
    const screen=page.locator('#screen')
    const checkWidth=async label=>{
      const overflow=await page.evaluate(()=>{
        const el=document.querySelector('dialog[open]')||document.documentElement
        return el.scrollWidth-el.clientWidth
      })
      assert(overflow<=2,`${label} at ${width}px overflows by ${overflow}px`)
    }
    const open=async pageName=>{
      await action('go.'+pageName,nav).click()
      await nav.locator(`[data-a="go.${pageName}"][aria-current="page"]`).waitFor()
      await checkWidth(pageName)
    }
    await page.goto(origin+base)
    await form('basics').waitFor()
    if(width>375)await action('lang').click()
    await checkWidth('welcome')
    await input('basics','height').fill('173')
    await input('basics','weight').fill('72.1')
    if(width===375)await input('basics','measured').check()
    await input('basics','age').fill('31')
    await save('basics')
    await checkWidth('interests')
    await input('interests','target').fill('2100')
    await input('interests','checked').check()
    await save('interests')
    const password='test-only-'+randomUUID()
    await input('new','password').fill(password)
    await input('new','again').fill(password)
    await form('new').getByRole('checkbox').check()
    await save('new')
    await nav.waitFor()
    if(await dialog.isVisible())await dialog.locator('#sheethead [data-a="close"]').click()
    await dialog.waitFor({state:'hidden'})
    await checkWidth('home')
    assert.equal(await action('go.training',screen).count(),0)
    assert.match(await screen.innerText(),/2[,.]?100/)
    assert.match(await screen.innerText(),/72[.,]1/)
    await action('quick',nav).click()
    await action('h.weight',dialog).click()
    await input('h.record','value').fill('71.3')
    await form('h.record').locator('select[name="unit"]').selectOption('kg')
    await save('h.record')
    await dialog.waitFor({state:'hidden'})
    await open('health')
    const weight=action('h.details-weight',screen)
    assert.match(await weight.innerText(),/71[.,]3/)
    await weight.click()
    await dialog.locator('svg[role="img"]').waitFor()
    await checkWidth('weight details')
    await dialog.locator('#sheethead [data-a="close"]').click()

    await action('h.setup',screen).click()
    await save('h.setup')
    await action('h.bp',dialog).waitFor()
    await checkWidth('BP week')
    await action('h.bp',dialog).click()
    await action('h.copy',dialog).click()
    await input('h.record','value').fill('121')
    await input('h.record','dia').fill('76')
    await input('h.record','pulse').fill('64')
    await checkWidth('BP record')
    await save('h.record')
    await dialog.waitFor({state:'hidden'})
    await action('h.week',screen).click()
    assert.match(await dialog.innerText(),/121\/76/)
    await dialog.locator('#sheethead [data-a="close"]').click()

    await open('food')
    await action('f.shop',screen).click()
    await checkWidth('groceries')
    await dialog.locator('[data-a="f.cart-days"][data-n="3"]').click()
    const item=action('f.cart-check',dialog).first()
    await item.click()
    await dialog.locator('[data-a="f.cart-check"][aria-checked="true"]').waitFor()
    await dialog.locator('#sheethead [data-a="close"]').click()
    await action('f.target',screen).first().click()
    await input('f.target','target').fill('2200')
    await save('f.target')
    await dialog.waitFor({state:'hidden'})
    assert.match(await screen.innerText(),/2[,.]?200/)
    await action('go.settings').click()
    await action('p.workout',screen).click()
    await save('p.workout')
    await dialog.waitFor({state:'hidden'})
    await action('p.workout',screen).waitFor()
    await checkWidth('training')
    await open('report')
    assert((await screen.innerText()).trim().length>20,'Report screen did not render')
    assert(await form('r.choose').locator('input[name="metrics"][value="bp"]').isChecked())
    await save('r.choose')
    await action('r.chat',dialog).waitFor()
    assert.match(await dialog.locator('#content').innerText(),/121\/76/)
    await checkWidth('report preview')
    await action('r.doctor',dialog).click()
    await action('r.pdf',dialog).waitFor()
    assert.match(await dialog.locator('#content').innerText(),/121\/76/)
    await checkWidth('consultation')
    await dialog.locator('#sheethead [data-a="close"]').click()
    await open('home')
    assert.match(await screen.locator('.wellness').innerText(),/71[.,]3/)
    await action('p.progress',screen).click()
    await checkWidth('progress')
    // Two readings on the same day use their median for the weekly trend.
    assert.match(await dialog.innerText(),width===375?/71[.,]7/:/71[.,]3/)
    await dialog.locator('#sheethead [data-a="close"]').click()
    await action('i.open',screen).click()
    await action('i.apple',dialog).click()
    const date=await input('i.apple','from').inputValue()
    const records=[{type:'rest',value:63,unit:'bpm',start:date+'T08:00:00-07:00'}]
    await input('i.apple','file').setInputFiles({name:'watch.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({records}))})
    await save('i.apple')
    await save('i.confirm')
    await dialog.waitFor({state:'hidden'})
    await action('h.details-rest',screen).waitFor()
    assert.match(await action('h.details-rest',screen).innerText(),/63/)
    if(browser.browserType().name()==='chromium'&&width===375){
      await action('go.settings').click()
      const [download]=await Promise.all([page.waitForEvent('download'),action('backup',screen).click()])
      const path=await download.path()
      assert.doesNotMatch(await readFile(path,'utf8'),/71\.3|121\/76|test-only-/)
      await action('restore',screen).click()
      await input('openfile','file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:await readFile(path)})
      await input('openfile','password').fill(password)
      await save('openfile')
      await input('restoreConfirm','password').fill(password)
      await form('restoreConfirm').getByRole('checkbox').check()
      await save('restoreConfirm')
      await dialog.waitFor({state:'hidden'})
    }
    await action('lock').click()
    await form('unlock').waitFor()
    assert.doesNotMatch(await screen.innerText(),/71[.,]3|121\/76/)
    if(browser.browserType().name()==='chromium'){
      await page.waitForFunction(()=>Boolean(navigator.serviceWorker?.controller))
      await context.setOffline(true)
    }
    await page.reload()
    await input('unlock','password').fill(password)
    await save('unlock')
    await nav.waitFor()
    await open('health')
    assert.match(await weight.innerText(),/71[.,]3/)
    await action('h.week',screen).click()
    assert.match(await dialog.innerText(),/121\/76/)
    assert.deepEqual(failures,[])
    console.log(browser.browserType().name(),width,'px passed')
  } finally {await context.close()}
}

server.listen(0,'127.0.0.1')
await once(server,'listening')
try {
  const origin=`http://127.0.0.1:${server.address().port}`
  for(const engine of targets) {
    const options={headless:true}
    if(engine==='chromium' && process.env.PULSO_CHROMIUM)options.executablePath=process.env.PULSO_CHROMIUM
    const browser=await engines[engine].launch(options)
    try {for(const width of [375,1280])await check(browser,origin,width)}
    finally {await browser.close()}
  }
} finally {
  server.close()
  server.closeAllConnections()
}
