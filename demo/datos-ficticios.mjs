// Datos inventados para la prueba local: ninguna persona, teléfono, pedido ni
// cantidad es real. Las fechas se calculan desde hoy para que el panel siempre
// tenga citas próximas y ventas recientes. Las ventas sacan las unidades del
// lote más viejo, igual que la web, para que Finanzas cuadre.

const F = '/catalogo/'
const ARTICULOS = [
  // Los 11 de ejemplo de la web (src/lib/store.ts).
  { kind: 'servicio', name: 'Diseño y perfilado de cejas', category: 'Cejas', description: 'Diseñamos tus cejas según la forma de tu rostro, con pinza y cera, para una mirada limpia y natural.', price: 50000, min: 45, g: 15, image: 'cejas.jpg', featured: true, images: ['lifting-pestanas.jpg'] },
  { kind: 'servicio', name: 'Pestañas por grupito', category: 'Pestañas', description: 'Pestañas por grupitos para una mirada más intensa y natural. Duran de 2 a 3 semanas con buen cuidado.', price: 90000, min: 60, g: 7, image: 'pestanas-grupito.jpg', featured: true },
  { kind: 'servicio', name: 'Lifting de pestañas', category: 'Pestañas', description: 'Levanta y curva tus pestañas naturales, sin extensiones. El efecto dura de 6 a 8 semanas.', price: 150000, min: 60, image: 'lifting-pestanas.jpg' },
  { kind: 'servicio', name: 'Limpieza facial profunda', category: 'Facial', description: 'Limpieza, exfoliación, extracción suave y mascarilla según tu tipo de piel. Sales con la piel fresca y luminosa.', price: 180000, min: 75, image: 'limpieza-facial.jpg', images: ['portada-facial.jpg'] },
  { kind: 'producto', name: 'Jabón de avena y miel', category: 'Jabones', description: 'Limpia sin resecar y calma la piel sensible. Hecho a mano con avena, miel y aceite de coco. Barra de 110 g.', price: 25000, image: 'jabon-avena-miel.jpg', lotes: [[70, 24, 10500, 'capital'], [18, 20, 11500, 'reinversion']] },
  { kind: 'producto', name: 'Jabón de rosa mosqueta', category: 'Jabones', description: 'Con aceite de rosa mosqueta y pétalos secos. Hidrata y deja un aroma suave y floral. Barra de 110 g.', price: 27500, image: 'jabon-rosa-mosqueta.jpg', featured: true, lotes: [[68, 30, 12000, 'capital']] },
  { kind: 'producto', name: 'Jabón de coco y oliva', category: 'Jabones', description: 'Espuma cremosa para todo el cuerpo, con aceite de coco y de oliva. Ideal para todos los días. Barra de 110 g.', price: 25000, image: 'jabon-coco-oliva.jpg', lotes: [[70, 24, 10000, 'capital']] },
  { kind: 'producto', name: 'Exfoliante de café', category: 'Cuerpo', description: 'Café molido, azúcar y aceite de coco para quitar la piel muerta y dejarla suave. Úsalo 2 veces por semana. Frasco de 200 g.', price: 45000, antes: 50000, image: 'exfoliante-cafe.jpg', lotes: [[66, 14, 19000, 'capital'], [14, 12, 20500, 'reinversion']] },
  { kind: 'producto', name: 'Mantequilla corporal de karité', category: 'Cuerpo', description: 'Nutrición profunda para la piel seca, con manteca de karité y cacao. Se absorbe rápido y no deja la piel grasosa. Frasco de 200 g.', price: 55000, g: 7, image: 'mantequilla-karite.jpg', featured: true, lotes: [[66, 18, 23500, 'capital']] },
  { kind: 'producto', name: 'Aceite corporal de almendras', category: 'Cuerpo', description: 'Aceite de almendras dulces con vitamina E para después del baño. Deja la piel suave y con brillo natural.', price: 60000, g: 7, image: 'aceite-almendras.jpg', opciones: [
    { name: 'Frasco de 100 ml', price: 60000, lotes: [[64, 9, 26000, 'capital']], dejar: 2 },
    { name: 'Frasco de 200 ml', price: 105000, lotes: [[40, 10, 47000, 'capital']], dejar: 6 },
    { name: 'Frasco de viaje, 30 ml', price: 22500, lotes: [[50, 6, 9000, 'capital']], dejar: 0 }] },
  { kind: 'producto', name: 'Bálsamo labial de rosa', category: 'Labios', description: 'Repara y protege los labios resecos con manteca de karité y aceite de rosa. Lata de 15 g.', price: 20000, image: 'balsamo-labial.jpg', lotes: [[60, 40, 7500, 'capital']] },
  // Casos difíciles que solo existen en la prueba: nombre largo, agotado, sin precio y oculto.
  { kind: 'producto', name: 'Set de regalo «Domingo en casa» con jabón de avena, exfoliante de café y mantequilla de karité', category: 'Sets de regalo', description: 'Artículo de prueba con nombre largo. Incluye un jabón de avena y miel de 110 g, un exfoliante de café de 200 g y una mantequilla corporal de karité de 200 g, en caja de cartón reciclado con tarjeta para dedicatoria.\n\nGuárdalo en un lugar fresco. Los tres productos se usan en este orden: limpiar, exfoliar y nutrir.', price: 118000, image: 'exfoliante-cafe.jpg', opciones: [
    { name: 'El set completo', price: 118000, image: 'exfoliante-cafe.jpg', lotes: [[30, 8, 56000, 'capital']] },
    { name: 'Solo el jabón de avena y miel', price: 25000, image: 'jabon-avena-miel.jpg', lotes: [[30, 12, 11500, 'capital']] },
    { name: 'Solo la mantequilla de karité', price: 55000, image: 'mantequilla-karite.jpg', lotes: [[30, 9, 23500, 'reinversion']] }] },
  { kind: 'producto', name: 'Jabón de carbón activado', category: 'Jabones', description: 'Artículo de prueba agotado.', price: 26000, image: 'jabon-coco-oliva.jpg', lotes: [[64, 6, 11000, 'capital']], dejar: 0 },
  { kind: 'producto', name: 'Vela de masaje de vainilla', category: 'Cuerpo', description: 'Artículo de prueba sin precio: sale como «Precio a consultar».', price: 0, image: 'mantequilla-karite.jpg', lotes: [[12, 5, 18000, 'capital']] },
  { kind: 'servicio', name: 'Laminado de cejas con tinte', category: 'Cejas', description: 'Servicio de prueba oculto: solo se ve en el panel.', price: 130000, min: 60, image: 'cejas.jpg', active: false },
]

const CLIENTAS = [
  ['Yocasta Reynoso', 'C/ Las Palmas 14, Los Mina, Santo Domingo Este', 'Piel sensible. Prefiere las tardes.'], ['Marleny Peña', 'Residencial Don Carlos, Apto. 3B, Santo Domingo', ''],
  ['Dahiana Castillo', 'Av. Independencia 220, Santo Domingo', 'Alérgica al aceite de almendras.'], ['Rosanna Familia', '', ''], ['Carolin Mejía', 'C/ 8 #31, Villa Mella', ''],
  ['Perla Santana', 'Ens. Ozama, C/ Costa Rica 9', ''], ['Ana Lucía Bautista de los Santos', 'Urbanización Fernández, C/ Central 77, Torre B, Apto. 1204, Distrito Nacional', 'Paga por transferencia.'],
  ['Scarlet Núñez', '', ''], ['Yanelis Tejada', 'San Isidro, Santo Domingo Este', ''], ['Miguelina Ogando', 'C/ Duarte 45, Haina', ''], ['Katherine Lora', '', 'Siempre viene con su hermana.'],
  ['Wendy Polanco', 'Herrera, C/ Primera 12', ''], ['Génesis Almonte', '', ''], ['Laura Batista', 'Gazcue, C/ Santiago 305', ''],
]

const DIA = 86400000
const semilla = (n) => () => ((n = Math.imul(n ^ (n >>> 15), 1 | n) + 0x6d2b79f5 | 0), ((n ^ (n >>> 14)) >>> 0) / 4294967296)
const dos = (n) => String(n).padStart(2, '0')

export async function sembrar(db) {
  const azar = semilla(20261218)
  const entre = (a, b) => a + Math.floor(azar() * (b - a + 1))
  const uno = (lista) => lista[Math.floor(azar() * lista.length)]
  const ahora = Date.now()
  const haceDias = (dias, hora = entre(9, 19), minuto = entre(0, 59)) => {
    // Hora de República Dominicana (UTC−4).
    const rd = new Date(ahora - 4 * 3600000 - dias * DIA)
    const fecha = new Date(Date.UTC(rd.getUTCFullYear(), rd.getUTCMonth(), rd.getUTCDate(), hora + 4, minuto))
    return fecha > new Date(ahora) ? new Date(ahora - entre(5, 90) * 60000) : fecha
  }
  const iso = (fecha) => fecha.toISOString().replace('T', ' ').replace('Z', '')
  const diaRD = (mas) => new Date(ahora - 4 * 3600000 + mas * DIA).toISOString().slice(0, 10)
  const usados = new Set()
  const folio = (prefijo, fecha) => {
    const rd = new Date(+fecha - 4 * 3600000)
    for (;;) { const f = `${prefijo}-${dos(rd.getUTCDate())}${dos(rd.getUTCMonth() + 1)}${rd.getUTCFullYear()}-${String(entre(0, 999999)).padStart(6, '0')}`; if (!usados.has(f)) { usados.add(f); return f } }
  }
  const clave = () => Array.from({ length: 32 }, () => Math.floor(azar() * 16).toString(16)).join('')
  const poner = async (tabla, fila) => {
    const campos = Object.keys(fila)
    const { rows } = await db.query(`INSERT INTO ${tabla} (${campos.join(', ')}) VALUES (${campos.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, campos.map((c) => fila[c]))
    return rows[0]
  }

  // Textos de la web: informan (qué se hace, dónde, cuándo y cómo se paga) y el contacto es ficticio.
  const textos = {
    eyebrow: '', heroTitle: 'Cejas, pestañas y faciales en Santo Domingo', heroCta: 'Ver servicios y agendar',
    heroDescription: 'Escoge el día y la hora en la web y te confirmamos por WhatsApp. También hacemos a mano jabones, mantequillas y aceites para la piel.',
    navBenefits: 'Cómo trabajamos', benefitsTitle: 'Cómo trabajamos',
    benefit1Title: 'Solo con cita', benefit1Text: 'Cada hora es para una sola clienta. Te escribimos por WhatsApp para confirmarla.',
    benefit2Title: 'Retoque incluido', benefit2Text: 'Los servicios que lo llevan dicen cuántos días tienes para volver sin pagar otra vez.',
    benefit3Title: 'Hecho a mano', benefit3Text: 'Los productos se hacen en pequeñas tandas, con ingredientes naturales.',
    servicesTitle: 'Servicios y precios', servicesDescription: 'El precio y lo que dura cada cita. El pago se coordina contigo, no en la web.',
    catalogTitle: 'Productos hechos a mano', catalogDescription: 'Jabones, exfoliantes, mantequillas y aceites corporales con ingredientes naturales.',
    storyTitle: 'Sobre Alma Esencial',
    storyText: 'Atendemos en Santo Domingo, de lunes a sábado y con cita previa.\n\nLos pedidos de productos se preparan después de confirmar contigo, por WhatsApp, la entrega y la forma de pago.',
    footerText: 'Cejas, pestañas, faciales y productos para la piel en Santo Domingo.',
    whatsapp: '18095550100', location: 'Santo Domingo, República Dominicana', instagram: '@almaesencial.prueba', tiktok: '@almaesencial.prueba', schedule: 'Lunes a sábado, de 9:00 a. m. a 6:00 p. m., con cita previa', paymentMethods: 'Efectivo, Transferencia', capitalInicial: '6000000', reinvestPercent: '50', productsSeeded: '1',
  }
  for (const [key, value] of Object.entries(textos)) await poner('content', { key, value })

  // Artículos y sus compras por lotes.
  const articulos = []
  const compras = (lotes) => (lotes ?? []).map(([dias, cantidad, costo, fondo]) => ({ fecha: haceDias(dias, 9, 0), cantidad, costo, fondo, quedan: cantidad }))
  for (const [n, a] of ARTICULOS.entries()) {
    const p = await poner('products', { kind: a.kind, name: a.name, category: a.category, description: a.description, price: a.price, original_price: a.antes ?? 0, duration_minutes: a.min ?? 0, guarantee_days: a.g ?? 0, image: F + a.image, images: (a.images ?? []).map((i) => F + i), featured: !!a.featured, active: a.active !== false, created_at: iso(haceDias(75 - articulos.length, 10, articulos.length)) })
    articulos.push({ ...p, lotes: compras(a.lotes), dejar: a.dejar, opciones: (a.opciones ?? []).map((o, i) => ({ ...p, optionId: (n + 1) * 100 + i + 1, opcion: o.name, name: `${p.name}: ${o.name}`, price: o.price, foto: o.image ? F + o.image : '', lotes: compras(o.lotes), dejar: o.dejar })) })
  }
  const servicios = articulos.filter((a) => a.kind === 'servicio' && a.active)
  // Lo que se vende: cada producto, o cada una de sus opciones.
  const productos = articulos.filter((a) => a.kind === 'producto' && a.price > 0).flatMap((a) => (a.opciones.length ? a.opciones : [a]))
  const cual = (p) => (p.optionId ? { optionId: p.optionId } : {})
  const existencia = (p) => p.lotes.reduce((s, l) => s + l.quedan, 0)
  const sacar = (p, cantidad, fecha) => {
    const t = { costo: 0, reinv: 0, reinvQty: 0 }; let faltan = cantidad
    for (const l of p.lotes) { if (!faltan) break; if (l.fecha > fecha) continue; const n = Math.min(faltan, l.quedan); l.quedan -= n; faltan -= n; t.costo += n * l.costo; if (l.fondo === 'reinversion') { t.reinv += n * l.costo; t.reinvQty += n } }
    return t
  }
  const disponible = (p, fecha) => p.lotes.filter((l) => l.fecha <= fecha).reduce((s, l) => s + l.quedan, 0)

  const clientas = []
  for (const [i, [name, address, notes]] of CLIENTAS.entries()) clientas.push(await poner('customers', { name, address, notes, phone: `809-555-${String(101 + i).padStart(4, '0')}`, email: i % 3 === 0 ? `${name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@ejemplo.test` : '', created_at: iso(haceDias(72 - i * 4)) }))

  const factura = async (tipo, origen, datos, fecha, pago) => {
    const f = await poner('invoices', { folio: folio('FAC', fecha), source_type: tipo, source_id: origen.id, customer_id: datos.customer_id, customer_name: datos.customer_name, phone: datos.phone, concept: datos.concepto, total: datos.total, paid: pago.reduce((s, p) => s + p.monto, 0), status: datos.anulada ? 'Cancelada' : pago.length ? (pago.reduce((s, p) => s + p.monto, 0) >= datos.total ? 'Pagada' : 'Abonado') : 'Pendiente', created_at: iso(fecha) })
    for (const p of pago) { const cuando = new Date(Math.min(ahora - 60000, +fecha + p.despues * DIA)); await poner('payments', { folio: folio('REC', cuando), invoice_id: f.id, amount: p.monto, method: p.metodo, note: p.nota ?? '', created_at: iso(cuando) }) }
    return f
  }
  const metodo = () => uno(['Efectivo', 'Transferencia', 'Transferencia', 'Efectivo', 'Tarjeta'])

  // Pedidos de los últimos dos meses (y ventas por fuera).
  const PEDIDOS = [59, 57, 54, 52, 49, 47, 44, 42, 40, 37, 35, 33, 30, 28, 27, 25, 23, 21, 20, 18, 16, 14, 13, 11, 10, 8, 7, 6, 5, 4, 3, 2, 2, 1, 1, 0, 0, 0]
  for (const [i, dias] of PEDIDOS.entries()) {
    const fecha = haceDias(dias); const c = uno(clientas); const porFuera = i % 6 === 4
    const cancelado = i === 9 || i === 26
    const items = []
    for (let n = entre(1, i % 5 === 0 ? 4 : 2); n > 0; n -= 1) {
      const p = uno(productos); if (items.some((l) => l.id === p.id && l.optionId === p.optionId)) continue
      const tope = disponible(p, fecha) - (p.dejar ?? 4); if (tope < 1) continue
      const quantity = Math.min(tope, entre(1, 3)); const linea = { id: p.id, ...cual(p), name: p.name, price: p.price, quantity }
      if (p.guarantee_days) linea.guaranteeDays = p.guarantee_days
      const t = cancelado ? { costo: 0, reinvQty: 0 } : sacar(p, quantity, fecha)
      linea.cost = Math.round(t.costo / quantity); if (t.reinvQty) { linea.reinvCost = t.reinv; linea.reinvQty = t.reinvQty }
      items.push(linea)
    }
    if (!items.length) continue
    const total = items.reduce((s, l) => s + l.price * l.quantity, 0)
    const reciente = dias <= 3
    const status = cancelado ? 'Cancelado' : porFuera ? 'Entregado' : dias === 0 ? 'Pendiente' : dias === 1 ? 'Preparando' : reciente ? 'Enviado' : 'Entregado'
    const abono = !porFuera && !cancelado && (i === 22 || i === 29)
    const pagado = !cancelado && !abono && (porFuera || (dias > 1 && i !== 24 && i !== 31))
    const o = await poner('orders', { order_number: folio(porFuera ? 'VTA' : 'PED', fecha), customer_id: c.id, customer_name: c.name, email: c.email, phone: c.phone, address: porFuera ? '' : c.address, items, total, status, payment_status: pagado ? 'Pagado' : 'Pendiente', access_token: clave(), created_at: iso(fecha) })
    await factura('pedido', o, { customer_id: c.id, customer_name: c.name, phone: c.phone, concepto: porFuera ? `Venta por fuera ${o.order_number} — ${items.reduce((s, l) => s + l.quantity, 0)} artículo(s)` : `Pedido ${o.order_number} — ${items.length} artículo(s)`, total, anulada: cancelado }, fecha, pagado ? [{ monto: total, metodo: metodo(), despues: porFuera ? 0 : entre(0, 2) }] : abono ? [{ monto: Math.round(total * 0.4 / 5000) * 5000 || 5000, metodo: 'Transferencia', despues: 1, nota: 'Primer abono' }] : [])
  }

  // Los que tienen que quedar casi agotados o agotados: se venden en persona.
  for (const p of productos.filter((x) => x.dejar !== undefined)) {
    while (existencia(p) > p.dejar) {
      const fecha = haceDias(entre(12, 50)); const quantity = Math.min(3, existencia(p) - p.dejar); const t = sacar(p, quantity, new Date(ahora)); const c = uno(clientas)
      const linea = { id: p.id, ...cual(p), name: p.name, price: p.price, quantity, cost: Math.round(t.costo / quantity) }; if (t.reinvQty) { linea.reinvCost = t.reinv; linea.reinvQty = t.reinvQty }
      const o = await poner('orders', { order_number: folio('VTA', fecha), customer_id: c.id, customer_name: c.name, phone: c.phone, items: [linea], total: p.price * quantity, status: 'Entregado', payment_status: 'Pagado', access_token: clave(), created_at: iso(fecha) })
      await factura('pedido', o, { customer_id: c.id, customer_name: c.name, phone: c.phone, concepto: `Venta por fuera ${o.order_number} — ${quantity} artículo(s)`, total: o.total }, fecha, [{ monto: o.total, metodo: 'Efectivo', despues: 0, nota: 'Venta por fuera' }])
    }
  }

  // Citas: pasadas, de hoy y próximas.
  const CITAS = [-58, -55, -51, -48, -46, -43, -41, -38, -36, -33, -31, -29, -26, -24, -22, -19, -17, -15, -12, -10, -8, -6, -5, -3, -2, -1, 0, 0, 0, 1, 1, 2, 3, 4, 6, 9, 13]
  for (const [i, dias] of CITAS.entries()) {
    const s = uno(servicios); const c = uno(clientas); const pasada = dias < 0
    const fecha = haceDias(Math.max(0, -dias + entre(1, 5))); const cancelada = i === 7 || i === 23
    const status = cancelada ? 'Cancelada' : pasada ? 'Completada' : dias === 0 ? (i % 2 ? 'Confirmada' : 'Pendiente') : i % 3 ? 'Confirmada' : 'Pendiente'
    const pagada = pasada && !cancelada && i !== 24; const conAbono = !pasada && i === 31
    const a = await poner('appointments', { appointment_number: folio('CITA', fecha), customer_id: c.id, customer_name: c.name, phone: c.phone, email: c.email, service_id: s.id, service_name: s.name, price: s.price, date: diaRD(dias), time: `${dos(dias === 0 ? [10, 14, 16][i % 3] : entre(9, 17))}:${uno(['00', '30'])}`, notes: i % 7 === 0 ? 'Es mi primera vez, quisiera algo muy natural.' : '', status, payment_status: pagada ? 'Pagado' : 'Pendiente', guarantee_days: s.guarantee_days, access_token: clave(), created_at: iso(fecha) })
    await factura('cita', a, { customer_id: c.id, customer_name: c.name, phone: c.phone, concepto: `${s.name} — cita del ${a.date} ${a.time}`, total: s.price, anulada: cancelada }, fecha, pagada ? [{ monto: s.price, metodo: metodo(), despues: Math.min(6, -dias > 0 ? 3 : 0) }] : conAbono ? [{ monto: 30000, metodo: 'Transferencia', despues: 0, nota: 'Para separar el día' }] : [])
  }

  // Lotes, costo actual y existencias.
  const costoDe = (p) => (p.lotes.find((l) => l.quedan > 0) ?? p.lotes.at(-1))?.costo ?? 0
  for (const p of articulos) {
    for (const o of p.opciones) for (const l of o.lotes) await poner('purchases', { product_id: p.id, option_id: o.optionId, product_name: o.name, fund: l.fondo, quantity: l.cantidad, unit_cost: l.costo, total_cost: l.cantidad * l.costo, remaining_quantity: l.quedan, notes: '', created_at: iso(l.fecha) })
    if (p.opciones.length) {
      const opciones = p.opciones.map((o) => ({ id: o.optionId, name: o.opcion, price: o.price, stock: existencia(o), image: o.foto, cost: costoDe(o) }))
      await db.query('UPDATE products SET stock = $1, cost = $2, options = $3 WHERE id = $4', [opciones.reduce((s, o) => s + o.stock, 0), opciones[0].cost, JSON.stringify(opciones), p.id])
      continue
    }
    for (const l of p.lotes) await poner('purchases', { product_id: p.id, product_name: p.name, fund: l.fondo, quantity: l.cantidad, unit_cost: l.costo, total_cost: l.cantidad * l.costo, remaining_quantity: l.quedan, notes: '', created_at: iso(l.fecha) })
    const proximo = p.lotes.find((l) => l.quedan > 0) ?? p.lotes.at(-1)
    if (proximo) await db.query('UPDATE products SET stock = $1, cost = $2 WHERE id = $3', [existencia(p), proximo.costo, p.id])
  }

  for (const [dias, type, description, amount] of [[60, 'negocio', 'Alquiler del local', 1200000], [52, 'negocio', 'Cera, pinzas y algodón', 285000], [41, 'personal', 'Retiro para la casa', 500000], [30, 'negocio', 'Alquiler del local', 1200000], [24, 'negocio', 'Cajas y etiquetas', 164000], [15, 'negocio', 'Luz', 238000], [9, 'personal', 'Regalo de cumpleaños', 180000], [4, 'negocio', 'Mensajería', 95000]]) await poner('expenses', { type, description, amount, created_at: iso(haceDias(dias)) })

  // Papelera: uno de cada cosa.
  const borrado = (dias) => iso(haceDias(dias))
  await poner('products', { kind: 'producto', name: 'Jabón de lavanda (viejo)', category: 'Jabones', description: 'Artículo de prueba en la papelera.', price: 24000, image: F + 'jabon-avena-miel.jpg', deleted_at: borrado(6) })
  await poner('customers', { name: 'Clienta repetida', phone: '809-555-0190', deleted_at: borrado(25) })
  const viejo = haceDias(20); const c0 = clientas[4]
  const o0 = await poner('orders', { order_number: folio('PED', viejo), customer_id: c0.id, customer_name: c0.name, phone: c0.phone, items: [{ id: productos[0].id, name: productos[0].name, price: productos[0].price, quantity: 2, cost: 10500 }], total: 50000, status: 'Cancelado', access_token: clave(), created_at: iso(viejo), deleted_at: borrado(12) })
  await poner('invoices', { folio: folio('FAC', viejo), source_type: 'pedido', source_id: o0.id, customer_id: c0.id, customer_name: c0.name, phone: c0.phone, concept: `Pedido ${o0.order_number} — 1 artículo(s)`, total: 50000, status: 'Cancelada', created_at: iso(viejo), deleted_at: borrado(12) })
  await poner('appointments', { appointment_number: folio('CITA', viejo), customer_id: c0.id, customer_name: c0.name, phone: c0.phone, service_id: servicios[0].id, service_name: servicios[0].name, price: servicios[0].price, date: diaRD(-14), time: '11:00', status: 'Cancelada', access_token: clave(), created_at: iso(viejo), deleted_at: borrado(13) })
  await poner('image_trash', { path: 'r2/foto-de-prueba.jpg', url: F + 'balsamo-labial.jpg', reason: 'Imagen reemplazada desde el panel de administración', deleted_at: borrado(3) })
}
