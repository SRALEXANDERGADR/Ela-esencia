// Une las capturas de antes y después, una al lado de la otra.
//   node demo/comparar.mjs   (necesita demo/capturas/antes y demo/capturas/despues)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const sharp = createRequire(import.meta.url)('sharp')
const en = (ruta) => fileURLToPath(new URL(`./capturas/${ruta}`, import.meta.url))
const letrero = (texto, ancho, alto, tam) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><text x="0" y="${alto * .72}" font-family="Segoe UI, Arial, sans-serif" font-size="${tam}" font-weight="600" fill="#2b241c">${texto}</text></svg>`)

async function hoja(salida, titulo, pantallas, { ancho, alto, columnas }) {
  const hueco = Math.round(ancho * .05); const tam = Math.round(ancho * (ancho < 600 ? .052 : .026)); const cabeza = tam * 2
  const par = ancho * 2 + hueco; const W = columnas * par + (columnas + 1) * hueco * 1.6; const filas = Math.ceil(pantallas.length / columnas); const bloque = alto + cabeza + hueco
  const capas = [{ input: letrero(titulo, Math.round(W - hueco * 2), cabeza * 2, tam * 1.6), left: Math.round(hueco * 1.6), top: Math.round(hueco * .4) }]
  for (const [i, [archivo, nombre]] of pantallas.entries()) {
    const x = Math.round(hueco * 1.6 + (i % columnas) * (par + hueco * 1.6)); const y = Math.round(cabeza * 2 + hueco + Math.floor(i / columnas) * bloque)
    for (const [j, lado] of ['antes', 'despues'].entries()) {
      const foto = await sharp(en(`${lado}/${archivo}.png`)).metadata(); const recorte = Math.min(foto.height, Math.round(alto * foto.width / ancho))
      capas.push({ input: letrero(`${nombre}: ${lado === 'antes' ? 'antes' : 'después'}`, ancho, cabeza, tam), left: x + j * (ancho + hueco), top: y })
      capas.push({ input: await sharp(en(`${lado}/${archivo}.png`)).extract({ left: 0, top: 0, width: foto.width, height: recorte }).resize({ width: ancho }).toBuffer(), left: x + j * (ancho + hueco), top: y + cabeza })
    }
  }
  await sharp({ create: { width: Math.round(W), height: Math.round(cabeza * 2 + hueco + filas * bloque), channels: 3, background: '#e9e4dc' } }).composite(capas).jpeg({ quality: 88 }).toFile(en(salida)); console.log(`demo/capturas/${salida}`)
}

const panel = [['panel-inicio', 'Inicio'], ['panel-citas', 'Citas'], ['panel-pedidos', 'Pedidos'], ['panel-facturas', 'Cobros'], ['panel-catalogo', 'Catálogo'], ['panel-finanzas', 'Finanzas'], ['panel-clientes', 'Clientas'], ['panel-contenido', 'Textos'], ['panel-entrar', 'Entrada']]
const de = (tipo) => panel.map(([a, n]) => [`${tipo}-${a}`, n])
await hoja('comparacion-tienda-telefono.jpg', 'Tienda en teléfono (390 píxeles)', [['movil-tienda-completa', 'Tienda completa']], { ancho: 390, alto: 5200, columnas: 1 })
await hoja('comparacion-tienda-computadora.jpg', 'Tienda en computadora (1440 píxeles)', [['pc-tienda-completa', 'Tienda completa']], { ancho: 1100, alto: 4300, columnas: 1 })
await hoja('comparacion-panel-telefono.jpg', 'Panel en teléfono (390 píxeles)', de('movil'), { ancho: 390, alto: 844, columnas: 3 })
await hoja('comparacion-panel-computadora.jpg', 'Panel en computadora (1440 píxeles)', de('pc'), { ancho: 900, alto: 563, columnas: 2 })
