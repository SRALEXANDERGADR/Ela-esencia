// Recorre la tienda como una clienta: busca, filtra, llena la bolsa, pide,
// agenda, cambia y cancela. Solo usa datos ficticios y no sale nada a WhatsApp.
//   node demo/pruebas/tienda.mjs [ancho] [alto]
import { BASE, abrirNavegador } from './comun.mjs'

const [ancho = 390, alto = 844] = process.argv.slice(2).map(Number)
const movil = ancho < 760
const nav = await abrirNavegador()
const ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, isMobile: movil, hasTouch: movil, locale: 'es-DO', permissions: ['clipboard-read', 'clipboard-write'] })
const p = await ctx.newPage(); p.setDefaultTimeout(9000)
const consola = []; const wa = []
p.on('console', (m) => { if (m.type() === 'error') consola.push(m.text().slice(0, 240)) })
p.on('pageerror', (e) => consola.push(`FALLO ${e.message.slice(0, 240)}`))
p.on('response', (r) => { if (r.status() >= 400) consola.push(`${r.status()} ${r.url()}`) })
await ctx.route(/wa\.me|whatsapp\.com/, (r) => { wa.push(decodeURIComponent(r.request().url())); return r.abort() })
await ctx.addInitScript(() => { delete Navigator.prototype.share })

let bien = 0; const mal = []
const paso = async (nombre, accion) => { try { await accion(); bien++; console.log('  bien ', nombre) } catch (e) { mal.push(nombre); console.log('  MAL  ', nombre, '\n        ', e.message.split('\n').slice(0, 3).join(' ')); await p.screenshot({ path: `${process.env.TEMP ?? '/tmp'}/tienda-${ancho}-mal-${mal.length}.png` }).catch(() => {}); await p.goto(BASE, { waitUntil: 'networkidle' }).catch(() => {}) } }
const exigir = (cosa, texto) => { if (!cosa) throw new Error(texto) }
const aviso = (texto) => p.locator('.aviso', { hasText: texto }).first().waitFor()
const capa = () => p.locator('[role=dialog]').last()
const sinCapas = () => p.waitForFunction(() => !document.querySelector('[role=dialog]'))
const boton = (nombre, donde = p) => donde.getByRole('button', { name: nombre }).first()
const tarjeta = (nombre) => p.locator('.producto', { hasText: nombre }).first()
const nombres = () => p.locator('.repisa .producto h3').allInnerTexts()
const abrirBolsa = async () => { await p.locator('.aviso button').first().click({ timeout: 900 }).catch(() => {}); await p.waitForTimeout(350); if (!await p.getByRole('dialog').count()) await p.getByRole('button', { name: /^Bolsa/ }).filter({ visible: true }).first().click(); await capa().waitFor() }
const piezas = async () => JSON.parse(await p.evaluate(() => localStorage.getItem('tienda-bolsa') || '[]')).reduce((s, l) => s + l.quantity, 0)

console.log(`Tienda en ${ancho} × ${alto}`)
await p.goto(`${BASE}/?plan=completo`, { waitUntil: 'networkidle' })
await paso('menú y salto a una sección', async () => {
  if (await p.locator('.cabeza-menu').isVisible()) { await p.locator('.cabeza-menu').click(); await capa().getByRole('link', { name: 'Preguntas frecuentes' }).click(); await sinCapas() }
  else await p.locator('.cabeza-nav a').last().click()
  await p.waitForFunction(() => scrollY > 800)
})
await paso('el botón de atrás cierra el menú y no se sale de la tienda', async () => {
  if (!await p.locator('.cabeza-menu').isVisible()) return
  await p.locator('.cabeza-menu').click(); await p.waitForTimeout(300); await p.goBack(); await sinCapas(); exigir(p.url().startsWith(BASE), 'se salió')
})
await paso('buscar en todo, sin tildes', async () => {
  await p.getByRole('button', { name: 'Buscar', exact: true }).first().click(); await capa().locator('input').fill('jabon'); await p.waitForTimeout(200)
  exigir(await capa().getByText(/Jabón/).count() >= 3, 'no encontró los jabones'); await p.keyboard.press('Escape'); await sinCapas()
})
await paso('filtrar por categoría y ordenar por precio', async () => {
  await p.locator('.categorias button', { hasText: 'Jabones' }).click(); exigir((await nombres()).every((n) => /jabón/i.test(n)), (await nombres()).join())
  await p.locator('.categorias button').first().click(); await p.locator('.ordenar select').selectOption('menor')
  const precios = (await p.locator('.repisa .producto').allInnerTexts()).map((t) => /RD\$([\d,]+\.\d\d)/.exec(t.replace(/Antes[^\n]*/g, ''))?.[1]).filter(Boolean).map((n) => Number(n.replace(/,/g, '')))
  exigir(precios.every((n, i) => !i || n >= precios[i - 1]), `desordenados: ${precios}`); await p.locator('.ordenar select').selectOption('destacados')
})
await paso('buscar algo que no hay y volver a ver todo', async () => {
  await p.locator('.herramientas .buscar input').fill('zapatos'); await p.getByText('No encontramos ese producto').waitFor(); await boton('Ver todos los productos').click(); exigir((await nombres()).length >= 6, 'no volvió')
})
await paso('ficha: fotos, ampliar, cantidad y agregar', async () => {
  await p.evaluate(() => localStorage.removeItem('tienda-bolsa')); await p.reload({ waitUntil: 'networkidle' })
  await tarjeta('Domingo').locator('h3 button').click(); await capa().locator('h2').waitFor()
  const flecha = capa().getByRole('button', { name: 'Foto siguiente' }); if (await flecha.isVisible().catch(() => false)) await flecha.click()
  await capa().locator('.carrusel-pista').click(); await boton('Acercar', p.locator('.grande')).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.locator('.ficha').getByRole('button', { name: 'Agregar uno' }).click(); await p.locator('.ficha-comprar .btn-1').click(); await aviso('Agregado a tu bolsa'); exigir(await piezas() === 2, `hay ${await piezas()}`); await p.keyboard.press('Escape'); await sinCapas()
})
await paso('bolsa: cantidad, quitar, deshacer y guardar al recargar', async () => {
  await tarjeta('rosa mosqueta').locator('.btn').first().click(); await abrirBolsa()
  await capa().getByRole('button', { name: 'Agregar uno' }).last().click(); exigir(await piezas() === 4, `hay ${await piezas()}`)
  await capa().getByRole('button', { name: /^Quitar Jabón/ }).click(); exigir(await piezas() === 2, 'no se quitó'); await p.locator('.aviso button', { hasText: 'Deshacer' }).click(); await p.waitForTimeout(200); exigir(await piezas() === 4, 'no volvió')
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(300); exigir(await piezas() === 4, 'se perdió al recargar')
})
await paso('agregar más de lo que hay avisa', async () => {
  await abrirBolsa(); const campo = capa().getByLabel('Cantidad').first(); await campo.fill('999'); await campo.blur(); exigir(await piezas() < 200, 'dejó poner 999'); await campo.fill('1'); await campo.blur(); await p.keyboard.press('Escape'); await sinCapas()
})
await paso('pedido: sin datos no se envía; con datos sale el número', async () => {
  await abrirBolsa(); await boton('Continuar con mis datos', capa()).click(); await boton('Enviar pedido', capa()).click()
  exigir(await p.evaluate(() => document.activeElement?.matches('#pedido :invalid')), 'no marcó el dato que falta')
  await p.locator('#pedido [name=name]').fill('Clienta de prueba'); await p.locator('#pedido [name=phone]').fill('809 555 0177'); await p.locator('#pedido [name=address]').fill('Calle de prueba 12, Piantini')
  await boton('Enviar pedido', capa()).click(); await p.locator('.listo').waitFor(); exigir(/PED-/.test(await capa().innerText()), 'sin número'); exigir(await piezas() === 0, 'la bolsa no se vació')
  const enlace = await capa().getByRole('link', { name: /WhatsApp/ }).getAttribute('href'); exigir(/^https:\/\/wa\.me\/\d+\?text=.*PED-/.test(enlace), enlace)
})
await paso('mis pedidos: cambiar el pedido devuelve todo a la bolsa', async () => {
  await boton('Ver mis citas y pedidos', capa()).click(); await boton('Cambiar pedido', capa()).click(); await capa().locator('.mia-cambio .btn-1').click(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('tienda-bolsa') || '[]').length === 2)
  await p.keyboard.press('Escape'); await sinCapas()
})
await paso('cita: escoger día y hora, y enviar', async () => {
  await p.locator('.servicio', { hasText: 'Limpieza facial' }).locator('.btn').first().click(); await p.locator('.dias button').nth(4).click(); await p.locator('#cita [name=time]').fill('10:30')
  await p.locator('#cita [name=name]').fill('Clienta de prueba'); await p.locator('#cita [name=phone]').fill('809 555 0177'); await p.locator('button[form=cita]').click(); await p.locator('.listo').waitFor(); exigir(/CIT/.test(await capa().innerText()), 'sin número')
})
await paso('mis citas: cambiar la fecha y después cancelar', async () => {
  await capa().getByRole('button', { name: 'Ver mis citas y pedidos' }).click(); await boton('Cambiar fecha', capa()).click(); await capa().locator('.mia-cambio .dias button').nth(6).click()
  await capa().locator('.mia-cambio .btn-1').click(); await aviso('Fecha cambiada'); await boton('Cancelar cita', capa()).click(); await capa().locator('.mia-cambio .btn-peligro').click(); await aviso('Cita cancelada'); await p.keyboard.press('Escape'); await sinCapas()
})
await paso('precio a consultar pregunta por WhatsApp; lo agotado no se agrega', async () => {
  await p.locator('.producto', { hasText: 'Precio a consultar' }).locator('.btn').first().click(); await p.waitForTimeout(700); exigir(wa.some((u) => u.includes('precio')), 'no abrió WhatsApp')
  exigir(await p.locator('.producto', { hasText: 'Agotado' }).count() > 0, 'no hay agotados'); exigir(!await p.locator('.producto', { hasText: 'Agotado' }).first().getByRole('button', { name: /Agregar/ }).count(), 'deja agregar lo agotado')
})
await paso('enlace directo a un producto y vuelta a la tienda', async () => {
  await p.goto(`${BASE}/catalogo/5`, { waitUntil: 'networkidle' }); await capa().locator('h2').waitFor(); await capa().getByRole('button', { name: /amiga/ }).click(); await aviso('Enlace copiado'); await boton('Cerrar', capa()).click(); await sinCapas(); await p.waitForFunction(() => location.pathname === '/')
})
await paso('teclado: el foco queda dentro de la ventana y vuelve a su botón', async () => {
  await p.evaluate(() => document.activeElement?.blur()); const b = p.locator('.servicio h3 button').first(); await b.focus(); await p.keyboard.press('Enter'); await capa().waitFor()
  for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); exigir(await p.evaluate(() => !!document.activeElement?.closest('[role=dialog], .avisos') || document.activeElement === document.body), `el foco se salió en el paso ${i}: ${await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120))}`) }
  await p.keyboard.press('Escape'); await sinCapas(); await p.waitForTimeout(200); exigir(await b.evaluate((e) => e === document.activeElement), 'el foco no volvió')
})
await paso('plan Básico: todo va por WhatsApp, sin bolsa', async () => {
  wa.length = 0; await p.goto(`${BASE}/?plan=basico`, { waitUntil: 'networkidle' }); exigir(await p.getByRole('button', { name: /^Bolsa/ }).count() === 0, 'sale la bolsa')
  await p.locator('.servicio .btn').first().click(); await p.waitForTimeout(600); await tarjeta('rosa mosqueta').locator('.btn').first().click(); await p.waitForTimeout(600); exigir(wa.some((u) => u.includes('agendar')) && wa.some((u) => u.includes('pedir')), wa.join())
})
await paso('plan Profesional: bolsa y citas, sin historial', async () => {
  await p.goto(`${BASE}/?plan=profesional`, { waitUntil: 'networkidle' }); exigir(await p.getByRole('button', { name: /^Bolsa/ }).count() > 0, 'falta la bolsa'); exigir(await p.getByRole('button', { name: /Mis citas/ }).count() === 0, 'sale el historial')
  await p.goto(`${BASE}/?plan=completo`, { waitUntil: 'networkidle' })
})
await nav.close()
const serios = consola.filter((t) => !/ERR_FAILED/.test(t))
console.log(`\n${bien} bien, ${mal.length} mal.${serios.length ? ` Errores de consola: ${serios.length}\n${[...new Set(serios)].join('\n')}` : ' Sin errores de consola.'}`)
process.exit(mal.length ? 1 : 0)
