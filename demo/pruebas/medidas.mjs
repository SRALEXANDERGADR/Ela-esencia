// Abre cada pantalla en cada ancho y busca lo que no debe pasar: cosas que se
// salen, textos cortados, botones muy chicos, fotos deformadas y fallos de
// accesibilidad (con axe-core).  node demo/pruebas/medidas.mjs [320,390,…]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { BASE, abrirNavegador, entrar } from './comun.mjs'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const anchos = (process.argv[2] ?? '320,375,390,430,768,1024,1366,1920').split(',').map(Number)
const altos = { 320: 640, 375: 667, 390: 844, 430: 932, 768: 1024, 1024: 768, 1366: 768, 1920: 1080 }
const pestanas = ['resumen', 'citas', 'pedidos', 'facturas', 'catalogo', 'finanzas', 'clientes', 'contenido', 'app', 'papelera']
const nav = await abrirNavegador(); let total = 0; const vistos = new Map()

const mirar = async (p, donde, conAxe) => {
  await p.waitForTimeout(500)
  const fallos = await p.evaluate(() => {
    const w = document.documentElement.clientWidth; const salida = []
    const nombre = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).join('.')}` : ''} «${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)}»`
    if (document.documentElement.scrollWidth > w) salida.push(`la página se sale ${document.documentElement.scrollWidth - w} px`)
    const seVe = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) && !e.closest('.gd-bar, .gd-overlay, .solo-lector, .saltar') }
    for (const e of document.querySelectorAll('button, a, select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), summary')) {
      if (!seVe(e)) continue; const r = e.getBoundingClientRect(); const enTexto = e.tagName === 'A' && getComputedStyle(e).display === 'inline'
      const extra = -2 * (parseFloat(getComputedStyle(e, '::after').top) || 0) // la zona de toque puede ser más grande que el texto
      if (e.closest('.g-cols')) continue // las barras del gráfico: el mismo dato sale en «Ver los números»
      if (w < 1000 && !enTexto && (r.height + Math.max(0, extra) < 36 || r.width < 36)) salida.push(`muy chico para el dedo (${Math.round(r.width)}×${Math.round(r.height)}): ${nombre(e)}`)
    }
    for (const e of document.querySelectorAll('main *, header *, footer *, nav *, aside *')) {
      if (!seVe(e)) continue; const s = getComputedStyle(e)
      if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis' && s.display !== 'inline') salida.push(`texto cortado: ${nombre(e)}`)
      if (e.tagName === 'IMG' && e.complete && e.naturalWidth && s.objectFit === 'fill') { const r = e.getBoundingClientRect(); if (Math.abs(r.width / r.height - e.naturalWidth / e.naturalHeight) > .04) salida.push(`foto deformada: ${nombre(e)} ${e.currentSrc.split('/').pop()}`) }
      if (e.tagName === 'IMG' && e.complete && !e.naturalWidth) salida.push(`foto rota: ${e.src}`)
    }
    return [...new Set(salida)].slice(0, 12)
  })
  if (conAxe) { await p.evaluate(axe); const r = await p.evaluate(() => window.axe.run({ exclude: [['.gd-bar'], ['.saltar']] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] }).then((x) => x.violations.map((v) => `axe ${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ') + (n.any[0]?.message ? ` — ${n.any[0].message}` : '')).join(' | ')}`.slice(0, 420)))); fallos.push(...r) }
  for (const f of fallos) { total++; const clave = f.replace(/\d+/g, '#'); if (!vistos.has(clave)) vistos.set(clave, { f, donde: [] }); vistos.get(clave).donde.push(donde) }
}

for (const ancho of anchos) {
  const movil = ancho < 760
  const ctx = await nav.newContext({ viewport: { width: ancho, height: altos[ancho] ?? 900 }, isMobile: movil, hasTouch: movil, locale: 'es-DO', reducedMotion: 'reduce' })
  const p = await ctx.newPage(); p.on('pageerror', (e) => { total++; vistos.set(e.message, { f: `error de la página: ${e.message}`, donde: [ancho] }) })
  const conAxe = ancho === 390 || ancho === 1366
  for (const plan of ['basico', 'profesional', 'completo']) {
    await p.goto(`${BASE}/?plan=${plan}`, { waitUntil: 'networkidle' })
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)) } window.scrollTo(0, 0) })
    await mirar(p, `${ancho} tienda ${plan}`, conAxe)
  }
  for (const ruta of ['politicas', 'terminos', 'catalogo/5', 'no-existe']) { await p.goto(`${BASE}/${ruta}`, { waitUntil: 'networkidle' }); await mirar(p, `${ancho} /${ruta}`, conAxe) }
  await p.goto(`${BASE}/admin`, { waitUntil: 'networkidle' }); await mirar(p, `${ancho} entrada`, conAxe)
  for (const tab of pestanas) { await entrar(p, tab); await mirar(p, `${ancho} panel ${tab}`, conAxe) }
  // Las ventanas también: la ficha, la reserva, la bolsa y los formularios del panel.
  const cerrar = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(400); const b = p.getByRole('button', { name: 'Cerrar sin guardar' }); if (await b.count()) { await b.click(); await p.waitForTimeout(400) } }
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await p.locator('.producto h3 button').first().click(); await mirar(p, `${ancho} ficha`, conAxe)
  // Al bajar hasta el final, la foto fija no se monta sobre «También te puede gustar».
  const encima = await p.evaluate(async () => {
    const mueve = document.querySelector('.ficha-mueve'); const parecidos = mueve.querySelector('.parecidos'); let peor = 0
    if (parecidos) for (let y = 0; y <= mueve.scrollHeight; y += 80) { mueve.scrollTop = y; await new Promise(requestAnimationFrame); for (const e of mueve.querySelectorAll('.ficha-foto, .miniaturas')) peor = Math.max(peor, e.getBoundingClientRect().bottom - parecidos.getBoundingClientRect().top) }
    return Math.round(peor)
  })
  if (encima > 0) { total++; vistos.set(`encima ${ancho}`, { f: `la foto se monta ${encima} px sobre los parecidos`, donde: [`${ancho} ficha`] }) }
  await cerrar()
  await p.locator('.servicio .btn').first().click(); await mirar(p, `${ancho} reserva`, conAxe); await cerrar()
  await p.locator('.producto .btn:not(.btn-wa)').first().click(); await p.locator('.aviso button').first().click(); await mirar(p, `${ancho} bolsa`, conAxe)
  await p.getByRole('button', { name: 'Continuar con mis datos' }).click(); await mirar(p, `${ancho} datos del pedido`, conAxe); await cerrar()
  for (const [tab, abrir] of [['citas', 'Nueva cita'], ['clientes', 'Nueva clienta'], ['pedidos', 'Registrar venta'], ['catalogo', 'Nuevo servicio'], ['finanzas', 'Registrar compra'], ['finanzas', 'Registrar gasto']]) {
    await entrar(p, tab); await p.locator('.cabecera').getByRole('button', { name: abrir }).first().click(); await mirar(p, `${ancho} formulario ${abrir}`, conAxe); await cerrar()
  }
  await entrar(p, 'pedidos'); await p.locator('.fila-abrir').first().click(); await mirar(p, `${ancho} detalle de pedido`, conAxe); await cerrar()
  await ctx.close(); console.log(`revisado ${ancho} px`)
}
await nav.close()
for (const { f, donde } of vistos.values()) console.log(`- ${f}\n    en: ${donde.slice(0, 6).join(', ')}${donde.length > 6 ? ` y ${donde.length - 6} más` : ''}`)
console.log(total ? `\n${vistos.size} cosas distintas por revisar.` : '\nTodo bien.')
