// Capturas de la web local.  node demo/capturar.mjs <carpeta> [plan]
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { abrirNavegador, entrar, BASE } from './pruebas/comun.mjs'
const [carpeta = 'antes', plan = 'completo'] = process.argv.slice(2)
const destino = fileURLToPath(new URL(`./capturas/${carpeta}/`, import.meta.url)); mkdirSync(destino, { recursive: true })
const navegador = await abrirNavegador()
for (const [nombre, opciones] of Object.entries({ movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1440, height: 900 } } })) {
  const contexto = await navegador.newContext({ ...opciones, locale: 'es-DO', timezoneId: 'America/Santo_Domingo', reducedMotion: 'reduce' })
  const pagina = await contexto.newPage()
  const foto = (n, completa) => pagina.screenshot({ path: `${destino}${nombre}-${n}.png`, fullPage: completa })
  const bajar = async () => { await pagina.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } for (const img of document.images) { img.loading = 'eager'; img.decoding = 'sync' } await Promise.all([...document.images].map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; setTimeout(r, 6000) }))); await Promise.all([...document.images].map((img) => img.decode().catch(() => {}))); scrollTo(0, 0) }); await pagina.waitForTimeout(900) }
  await pagina.goto(`${BASE}/?plan=${plan}`, { waitUntil: 'networkidle' }); await foto('tienda-portada'); await bajar(); await foto('tienda-completa', true)
  await pagina.goto(`${BASE}/politicas`, { waitUntil: 'networkidle' }); await foto('politicas', true)
  await entrar(pagina); await foto('panel-inicio', true)
  for (const tab of ['citas', 'pedidos', 'facturas', 'catalogo', 'finanzas', 'clientes', 'contenido', 'app', 'papelera']) { await pagina.goto(`${BASE}/admin?tab=${tab}`, { waitUntil: 'networkidle' }); await pagina.waitForTimeout(700); await foto(`panel-${tab}`) ; if (carpeta !== 'antes') await foto(`panel-${tab}-completa`, true) }
  await contexto.clearCookies(); await pagina.goto(`${BASE}/admin`, { waitUntil: 'networkidle' }); await foto('panel-entrar')
  await contexto.close()
}
await navegador.close()
