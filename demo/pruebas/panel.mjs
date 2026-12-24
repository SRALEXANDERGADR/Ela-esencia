// Recorre el panel como la dueña y comprueba que cada acción guarde de verdad.
// Solo toca los datos ficticios de esta computadora.
//   node demo/pruebas/panel.mjs [ancho] [alto]
import { createRequire } from 'node:module'
import { BASE, abrirNavegador, clavePanel, entrar } from './comun.mjs'

const [ancho = 390, alto = 844] = process.argv.slice(2).map(Number)
const movil = ancho < 760; const conBarra = ancho < 1000
const sello = String(Date.now()).slice(-5)
const nav = await abrirNavegador()
const ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, isMobile: movil, hasTouch: movil, locale: 'es-DO', acceptDownloads: true })
const p = await ctx.newPage()
p.setDefaultTimeout(9000)
const consola = []
p.on('console', (m) => { if (m.type() === 'error') consola.push(m.text().slice(0, 240)) })
p.on('pageerror', (e) => consola.push(`FALLO ${e.message.slice(0, 240)}`))
await ctx.route(/wa\.me|whatsapp\.com/, (r) => r.abort()) // nunca sale nada hacia WhatsApp

let bien = 0; const mal = []
const paso = async (nombre, accion) => { try { await accion(); bien++; console.log('  bien ', nombre) } catch (e) { mal.push(nombre); console.log('  MAL  ', nombre, '\n        ', e.message.split('\n').slice(0, 3).join(' ')); await p.screenshot({ path: `${process.env.TEMP ?? '/tmp'}/panel-${ancho}-mal-${mal.length}.png` }).catch(() => {}); await p.reload({ waitUntil: 'networkidle' }).catch(() => {}) } }
const exigir = (cosa, texto) => { if (!cosa) throw new Error(texto) }
const aviso = (texto) => p.locator('.aviso', { hasText: texto }).first().waitFor()
const ventana = () => p.locator('[role=dialog]').last()
const boton = (nombre, donde = p) => donde.getByRole('button', { name: nombre, exact: true }).first()
const crear = async (corto, largo, pantalla = 'resumen') => {
  await entrar(p, pantalla)
  if (conBarra) { await p.locator('.panel-crear').click(); await p.locator('.crear').getByRole('button', { name: corto, exact: true }).click() }
  else if (corto === 'Gasto') { await entrar(p, 'finanzas'); await boton('Registrar gasto').click() }
  else await p.locator('.rapidas').getByRole('button', { name: largo }).click()
  await ventana().waitFor()
}
const buscar = async (texto) => { await p.locator('.buscar-lista input').fill(texto); await p.waitForTimeout(250) }
const menu = async (fila, accion) => { await fila.getByRole('button', { name: /Más acciones/ }).click(); await p.getByRole('menuitem', { name: accion }).click() }
const sinVentanas = () => p.waitForFunction(() => !document.querySelector('[role=dialog]'))

console.log(`Panel en ${ancho} × ${alto}`)
await paso('una contraseña mala avisa', async () => {
  await p.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
  await p.locator('input[type=password]').fill('no-es-esta'); await boton('Entrar').click()
  await p.getByRole('alert').first().waitFor()
})
await paso('ver y esconder la contraseña, y entrar', async () => {
  await p.locator('input[name=password]').fill(clavePanel())
  await p.locator('.campo-clave button').click(); exigir(await p.locator('input[name=password]').getAttribute('type') === 'text', 'no se vio')
  await p.locator('.campo-clave button').click(); await boton('Entrar').click()
  await p.locator('.cabecera h1').waitFor()
})
const clienta = `Prueba ${sello}`
await paso('crear una clienta', async () => {
  await crear('Clienta', 'Nueva clienta'); const v = ventana()
  await v.getByLabel('Nombre completo').fill(clienta); await v.getByLabel('Teléfono').fill('809-555-0' + sello.slice(-3))
  await boton('Guardar clienta', v).click(); await aviso('Clienta'); await sinVentanas()
})
await paso('cerrar un formulario a medias pregunta primero', async () => {
  await crear('Clienta', 'Nueva clienta'); await ventana().getByLabel('Nombre completo').fill('a medias'); await p.keyboard.press('Escape')
  await boton('Seguir editando').click(); await p.waitForTimeout(400)
  exigir(await ventana().getByLabel('Nombre completo').inputValue() === 'a medias', 'se perdió lo escrito')
  await p.keyboard.press('Escape'); await boton('Cerrar sin guardar').click(); await sinVentanas()
})
await paso('editar la clienta desde la lista', async () => {
  await entrar(p, 'clientes'); await buscar(clienta); const fila = p.locator('.fila.fila-clienta').first()
  await menu(fila, /Editar/); await ventana().getByLabel(/Notas/).fill('Prefiere las mañanas'); await boton('Guardar cambios', ventana()).click(); await aviso('Clienta')
  await p.locator('.fila.fila-clienta', { hasText: 'Prefiere las mañanas' }).waitFor()
})
await paso('agendar una cita', async () => {
  await crear('Cita', 'Nueva cita'); const v = ventana()
  await v.locator('.rapidos-dias button').nth(3).click(); await v.getByLabel('Hora').fill('16:15')
  await v.getByLabel('Nombre de la clienta').fill(clienta); await v.getByLabel('Teléfono').fill('809-555-0199')
  await boton('Agendar cita', v).click(); await aviso('Cita agendada'); await sinVentanas()
})
const filaCita = () => p.locator('.fila.fila-cita', { hasText: clienta }).first()
await paso('confirmar la cita y marcarla pagada (con su abono)', async () => {
  await entrar(p, 'citas'); await buscar(clienta)
  await filaCita().locator('select').nth(0).selectOption('Confirmada'); await aviso('Ahora está: confirmada')
  await filaCita().locator('select').nth(1).selectOption('Pagado'); await ventana().getByText(/Te pagaron/).waitFor(); await boton('Sí, marcar pagado').click(); await aviso('Pago: pagado')
  await p.waitForFunction(() => !document.querySelector('.fila.fila-cita .nota-factura')); exigir(await filaCita().locator('select').nth(1).inputValue() === 'Pagado', 'no quedó pagada')
})
await paso('ver la cita, su factura y el enlace de WhatsApp', async () => {
  await filaCita().locator('.fila-abrir').click(); const v = ventana(); await v.locator('.factura').waitFor()
  exigir((await v.locator('a.btn-wa').getAttribute('href')).startsWith('https://wa.me/1809'), 'enlace de WhatsApp')
  await p.waitForTimeout(150); await p.goBack(); await sinVentanas(); exigir(p.url().includes('tab=citas'), 'atrás se salió de la pantalla')
})
await paso('descargar la factura en PDF', async () => {
  await filaCita().locator('.fila-abrir').click(); const [archivo] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), boton('Descargar', ventana()).click()])
  exigir(/\.pdf$/i.test(archivo.suggestedFilename()), archivo.suggestedFilename()); await p.keyboard.press('Escape'); await sinVentanas()
})
await paso('cita a la papelera y de vuelta', async () => {
  await menu(filaCita(), /papelera/); await boton('Enviar a la papelera', ventana()).click()
  if (await p.getByText('Esta factura ya tiene abonos').waitFor({ timeout: 2500 }).then(() => true, () => false)) await boton('Sí, continuar').click()
  await aviso('Enviado a la papelera'); await entrar(p, 'papelera')
  const fila = p.locator('.fila.fila-papelera', { hasText: `Cita de ${clienta}` }); await boton('Restaurar', fila).click(); await aviso('Cita restaurada')
  await entrar(p, 'citas'); await boton(/Todas/).click().catch(() => p.locator('.filtros button').last().click()); await buscar(clienta)
  exigir(await filaCita().locator('select').nth(0).inputValue() === 'Cancelada', 'no volvió como cancelada')
})
const unidades = async (nombre) => { await entrar(p, 'catalogo'); await p.locator('.segmentos button').nth(1).click(); await buscar(nombre); return p.locator('.fila.fila-articulo').first().locator('.fila-datos').innerText() }
await paso('registrar una venta con dos productos, sin pagar', async () => {
  const antes = await unidades('Bálsamo labial')
  await crear('Venta', 'Registrar venta'); const v = ventana()
  const escoger = async (n, texto) => { const l = v.locator('.linea').nth(n); await l.getByRole('combobox').fill(texto); await l.getByRole('option').first().click(); await l.locator('.elegido', { hasText: texto }).waitFor() }
  await v.locator('.capa-pie .btn-1').click(); await v.getByText('Escoge el producto').waitFor(); await escoger(0, 'Bálsamo labial'); await v.getByRole('button', { name: 'Agregar uno' }).click(); exigir(await v.getByLabel('Cantidad').inputValue() === '2', 'la cantidad no subió')
  await boton('Agregar otro producto', v).click(); await escoger(1, 'Jabón de avena')
  await v.getByText('No, queda pendiente').click(); await v.getByLabel(/Nombre de la clienta/).fill(clienta)
  await v.locator('.capa-pie .btn-1').click(); await aviso('Venta'); await sinVentanas()
  exigir(await unidades('Bálsamo labial') !== antes, `la existencia no bajó (${antes})`)
})
await paso('abonar la mitad y luego el resto', async () => {
  await entrar(p, 'facturas'); await buscar(clienta); const fila = () => p.locator('.fila.fila-factura', { hasText: 'Venta' }).first()
  await boton('Abonar', fila()).click(); let v = ventana(); await boton('La mitad', v).click(); await v.getByRole('button', { name: 'Transferencia' }).click(); await v.locator('.capa-pie .btn-1').click(); await aviso('Abono registrado'); await sinVentanas()
  await fila().getByText(/Pagó/).waitFor(); await boton('Abonar', fila()).click(); v = ventana(); await v.locator('.capa-pie .btn-1').click(); await fila().getByText('Pagada').waitFor()
})
await paso('el pedido quedó pagado; cambiar su estado', async () => {
  await entrar(p, 'pedidos'); await buscar(clienta); const fila = p.locator('.fila.fila-pedido', { hasText: clienta }).first()
  exigir(await fila.locator('select').nth(1).inputValue() === 'Pagado', 'no quedó pagado')
  await fila.locator('select').nth(0).selectOption('Enviado'); await aviso('Ahora está: enviado')
})
const producto = `Jabón de prueba ${sello}`
await paso('crear un producto con foto y registrar su compra', async () => {
  const sharp = createRequire(import.meta.url)('sharp'); const foto = await sharp({ create: { width: 1400, height: 900, channels: 3, background: '#c9a26a' } }).jpeg().toBuffer()
  await crear('Producto', 'Nuevo producto'); const v = ventana()
  await v.locator('input[type=file]').first().setInputFiles({ name: 'jabon.jpg', mimeType: 'image/jpeg', buffer: foto }); await v.locator('.fotos li img').first().waitFor()
  await v.getByLabel('Nombre', { exact: true }).fill(producto); await v.getByRole('button', { name: 'Jabones' }).click(); await v.getByLabel('Descripción').fill('Solo para probar.')
  await v.getByLabel(/^Precio/).first().fill('325'); await boton('Crear producto', v).click(); await aviso('Producto creado')
  const c = p.getByRole('dialog', { name: 'Registrar compra' }); await c.waitFor(); await c.getByLabel('Cuántas compraste').fill('8'); await c.getByLabel('Costo de cada una').fill('120')
  await c.locator('.capa-pie .btn-1').click(); await aviso(/Compra/); await sinVentanas(); exigir((await unidades(producto)).includes('8'), 'no quedaron 8 unidades')
})
await paso('editar el precio y esconderlo de la tienda', async () => {
  const fila = p.locator('.fila.fila-articulo').first(); await fila.getByRole('button', { name: /Editar/ }).click(); await ventana().getByLabel(/^Precio/).first().fill('300'); await boton('Guardar cambios', ventana()).click(); await aviso('Cambios'); await sinVentanas()
  await fila.getByText('RD$300').waitFor(); await fila.getByRole('switch').click(); await aviso('Ya no se ve en la tienda')
  const t = await ctx.newPage(); await t.goto(BASE, { waitUntil: 'networkidle' }); exigir(!(await t.locator('body').innerText()).includes(producto), 'sigue en la tienda'); await t.close()
  await fila.getByRole('switch').click(); await aviso('Ya se ve en la tienda')
})
await paso('borrar el producto y borrarlo para siempre', async () => {
  await menu(p.locator('.fila.fila-articulo').first(), /papelera/); await boton('Enviar a la papelera', ventana()).click(); await aviso('Enviado a la papelera'); await entrar(p, 'papelera')
  await boton('Borrar ya', p.locator('.fila.fila-papelera', { hasText: producto })).click(); await boton('Borrar para siempre', ventana()).click(); await aviso('Borrado para siempre')
})
const conOpciones = `Aceite de prueba ${sello}`
const filaOpc = () => p.locator('.fila.fila-articulo', { hasText: conOpciones }).first()
await paso('un producto normal pasa a tener opciones sin perder lo que tenía', async () => {
  const sharp = createRequire(import.meta.url)('sharp'); const foto = (color) => sharp({ create: { width: 900, height: 900, channels: 3, background: color } }).jpeg().toBuffer()
  await crear('Producto', 'Nuevo producto'); let v = ventana()
  await v.getByLabel('Nombre', { exact: true }).fill(conOpciones); await v.getByRole('button', { name: 'Cuerpo' }).click(); await v.getByLabel('Descripción').fill('Solo para probar.'); await v.getByLabel(/^Precio/).first().fill('400')
  await boton('Crear producto', v).click(); const c = p.getByRole('dialog', { name: 'Registrar compra' }); await c.waitFor(); await c.getByLabel('Cuántas compraste').fill('5'); await c.getByLabel('Costo de cada una').fill('150'); await c.locator('.capa-pie .btn-1').click(); await aviso(/Compra/); await sinVentanas(); await unidades(conOpciones)
  await boton('Editar', filaOpc()).click(); v = ventana(); await v.getByRole('button', { name: /Agregar opciones/ }).click(); const o = (n) => v.locator('.editor-opciones li').nth(n)
  exigir(await o(0).getByLabel('Precio').inputValue() === '400' && await o(0).getByLabel('Unidades').inputValue() === '5', 'la primera no heredó lo que había')
  await o(0).getByRole('textbox', { name: 'Opción 1' }).fill('100 ml'); await o(1).getByRole('textbox', { name: 'Opción 2' }).fill('200 ml'); await o(1).getByLabel('Precio').fill('700')
  for (const [n, color] of [[0, '#c9a26a'], [1, '#85532f']]) { await o(n).locator('input[type=file]').setInputFiles({ name: `o${n}.jpg`, mimeType: 'image/jpeg', buffer: await foto(color) }); await o(n).getByRole('button', { name: /Quitar la foto/ }).waitFor() }
  await boton('Guardar cambios', v).click(); await aviso('Cambios'); await sinVentanas(); exigir(/RD\$400/.test(await filaOpc().locator('.fila-precio').innerText()), await filaOpc().innerText()); exigir(/5 unidades/.test(await filaOpc().innerText()) && /200 ml: agotada/.test(await filaOpc().innerText()), await filaOpc().innerText())
})
await paso('comprar y vender una opción solo mueve las unidades de esa', async () => {
  await boton('Reponer', filaOpc()).click(); let v = ventana(); await v.getByText('Escoge cuál opción').waitFor(); exigir(await v.getByRole('option').count() === 2, 'no salen sus dos opciones'); await v.getByRole('option', { name: /200 ml/ }).click(); await v.getByLabel('Cuántas compraste').fill('6'); await v.getByLabel('Costo de cada una').fill('300'); await v.locator('.capa-pie .btn-1').click(); await aviso(/Compra/); await sinVentanas()
  await crear('Venta', 'Registrar venta'); v = ventana(); await v.locator('.linea').first().getByRole('combobox').fill(`${sello}: 200`); await v.getByRole('option').first().click(); exigir(await v.getByLabel('Precio de cada una').inputValue() === '700', 'no puso el precio de la opción'); await v.getByRole('button', { name: 'Agregar uno' }).click(); await v.locator('.capa-pie .btn-1').click(); await aviso('Venta'); await sinVentanas()
  await unidades(conOpciones); await boton('Editar', filaOpc()).click(); v = ventana(); const quedan = await v.locator('.editor-opciones').getByLabel('Unidades').evaluateAll((l) => l.map((e) => e.value)); exigir(quedan.join() === '5,4', `quedaron ${quedan}`)
  await v.getByRole('button', { name: 'Quitar 200 ml' }).click(); await v.getByText(/le quedan 4 sin vender/).waitFor()
  await v.getByRole('textbox', { name: 'Opción 2' }).fill('250 ml'); await v.getByRole('button', { name: 'Subir 250 ml' }).click(); await boton('Guardar cambios', v).click(); await aviso('Cambios'); await sinVentanas()
  const t = await ctx.newPage(); await t.goto(BASE, { waitUntil: 'networkidle' }); const tarjeta = t.locator('.producto', { hasText: conOpciones }); if (!await tarjeta.count()) await t.getByRole('button', { name: /Ver .*más/ }).first().click().catch(() => {})
  exigir(await tarjeta.locator('.producto-muestras button').count() === 2, 'no salen las dos en la tienda'); await tarjeta.locator('.producto-muestras button').first().click(); exigir(/RD\$700/.test(await tarjeta.innerText()) && /250 ml/.test(await tarjeta.innerText()), 'la primera no es la de 250 ml'); await t.close()
  await menu(filaOpc(), /compras/); v = ventana(); exigir(await v.locator('.fila-lote').count() === 2, 'no están sus dos compras'); await p.keyboard.press('Escape'); await sinVentanas()
})
await paso('borrar el producto con opciones', async () => {
  await menu(filaOpc(), /papelera/); await boton('Enviar a la papelera', ventana()).click(); await aviso('Enviado a la papelera'); await entrar(p, 'papelera')
  await boton('Borrar ya', p.locator('.fila.fila-papelera', { hasText: conOpciones })).click(); await boton('Borrar para siempre', ventana()).click(); await aviso('Borrado para siempre')
})
await paso('registrar un gasto y borrarlo', async () => {
  await crear('Gasto'); const v = ventana(); await v.getByLabel('En qué se gastó').fill(`Empaques ${sello}`); await v.getByLabel('Monto').fill('150'); await v.locator('.capa-pie .btn-1').click(); await aviso('Gasto'); await sinVentanas()
  await entrar(p, 'finanzas'); await p.getByRole('button', { name: /Gastos/ }).click(); const fila = p.locator('.fila.fila-gasto', { hasText: `Empaques ${sello}` }); await fila.locator('.btn-icono').click(); await boton('Borrar gasto', ventana()).click(); await aviso('Gasto borrado')
})
await paso('los textos sin guardar no se pierden al cambiar de pantalla', async () => {
  await entrar(p, 'contenido'); const campo = p.getByLabel('Descripción').first(); const original = await campo.inputValue(); await campo.fill(`${original} ${sello}`)
  if (conBarra) { await p.locator('.panel-barra button').first().click() } else await p.locator('.lado nav button').first().click()
  await p.locator('h1', { hasText: /Buen/ }).waitFor(); await p.goBack(); await p.locator('h1', { hasText: 'Textos' }).waitFor()
  exigir((await campo.inputValue()).endsWith(sello), 'se perdió el texto'); await p.locator('.guardar-barra .btn-1').click(); await aviso('Textos guardados')
  const t = await ctx.newPage(); await t.goto(BASE, { waitUntil: 'networkidle' }); exigir((await t.locator('body').innerText()).includes(sello), 'no salió en la tienda'); await t.close()
  await campo.fill(original); await p.locator('.guardar-barra .btn-1').click(); await p.waitForFunction(() => document.querySelector('.guardar-barra')?.getAttribute('data-visible') === 'false')
})
await paso('el buscador encuentra y abre', async () => {
  await entrar(p, 'resumen'); await p.keyboard.press('Control+k'); await p.keyboard.type(clienta.toLowerCase()); await p.locator('[role=option]').first().waitFor(); await p.keyboard.press('Enter'); await ventana().getByText(clienta).first().waitFor(); await p.keyboard.press('Escape'); await sinVentanas()
})
await paso('borrar la clienta', async () => {
  await entrar(p, 'clientes'); await buscar(clienta); await menu(p.locator('.fila.fila-clienta').first(), /papelera/); await boton('Enviar a la papelera', ventana()).click(); await aviso('Enviado a la papelera')
})
await paso('salir', async () => {
  if (conBarra) { await p.locator('.panel-barra button').last().click(); await boton('Salir', ventana()).click() } else await boton('Salir').click()
  await p.locator('input[type=password]').waitFor()
})
await nav.close()
const serios = consola.filter((t) => !/ERR_FAILED|401/.test(t))
console.log(`\n${bien} bien, ${mal.length} mal.${serios.length ? ` Errores de consola: ${serios.length}\n${[...new Set(serios)].join('\n')}` : ' Sin errores de consola.'}`)
process.exit(mal.length ? 1 : 0)
