import { BRAND } from './brand'
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import { db } from '../../db'
import { appointments, content, customers, expenses, imageTrash, invoices, orders, payments, products, purchases, pushSubscriptions } from '../../db/schema'
import { createSession, clearSession, verifyPassword, verifySession } from './auth'
import { parseEmailList, sendAppointmentNotificationEmail, sendOrderNotificationEmail } from './email'
import { deleteImage, imagePathFromUrl } from './fotos'
import { formatMoney } from './money'
import { MAX_OPCIONES, MIN_OPCIONES, claveDe, nombreConOpcion, opcionDe, type Opcion } from './opciones'
import { CLAVES_POR_FUNCION, puede, type Funcion } from './plan'
import { currentPlan, requirePlan } from './plan-server'
import { generateVapidKeys, sendPush } from './push'
import type { PushMessage, VapidKeys } from './push'

// Días que un elemento permanece en papelera (productos, clientes, pedidos,
// citas e imágenes) antes de eliminarse definitivamente. Ver sección 8 del
// pedido de mejoras: las facturas y registros financieros NUNCA entran
// aquí, solo se archivan (status 'Cancelada').
const TRASH_DAYS = 30
const TRASH_MS = TRASH_DAYS * 24 * 60 * 60 * 1000

export type CartLine = { productId: number; optionId?: number; optionName?: string; name: string; price: number; quantity: number; image: string }

const defaultContent: Record<string, string> = {
  brandName: BRAND.name,
  brandTagline: BRAND.tagline,
  navServices: 'Servicios',
  navCatalog: 'Productos',
  navBenefits: 'Por qué elegirnos',
  navContact: 'Contacto',
  eyebrow: 'Belleza · Cuidado · Bienestar',
  heroTitle: BRAND.tagline,
  heroDescription: 'Cejas, pestañas y faciales hechos con calma, y productos naturales hechos a mano para cuidar tu piel todos los días.',
  heroCta: 'Ver servicios y productos',
  heroImage: '/catalogo/portada-facial.jpg',
  benefitsTitle: 'Mímate. Cuida tu piel. Siéntete tú.',
  benefit1Title: 'Hecho a mano',
  benefit1Text: 'Jabones, mantequillas y aceites con ingredientes naturales.',
  benefit2Title: 'Atención con calma',
  benefit2Text: 'Cada cita es solo para ti, sin prisa.',
  benefit3Title: 'Belleza natural',
  benefit3Text: 'Resaltamos lo que ya tienes, sin exagerar.',
  servicesTitle: 'Servicios de belleza',
  servicesDescription: 'Cejas, pestañas y faciales pensados para realzar tu mirada y tu piel de forma natural.',
  catalogTitle: 'Hecho a mano',
  catalogDescription: 'Jabones, mantequillas y aceites corporales con ingredientes naturales que limpian, nutren y cuidan tu piel.',
  storyTitle: BRAND.tagline,
  storyText: `${BRAND.name} nace de una idea sencilla: cuidarte también es quererte. Por eso cada producto se hace a mano, en pequeñas tandas, y cada cita se adapta a ti y a tu tiempo.`,
  footerText: 'Belleza, cuidado y bienestar en República Dominicana.',
  // Los datos de contacto los pone cada dueña en «Textos de la web».
  whatsapp: '',
  location: '',
  instagram: '',
  tiktok: '',
  schedule: 'Lunes a sábado · con cita previa',
  // Se muestran en el pie de la tienda (separados por coma). Vacío = no se muestran.
  paymentMethods: 'Efectivo, Transferencia',
  developerCredit: 'Diseño y desarrollo de la tienda',
  cartTitle: 'Tu pedido',
  checkoutTitle: 'Completa tu pedido',
  appointmentTitle: 'Agenda tu cita',
  // Sale en la factura cuando algo tiene retoque gratis o días de cambio.
  guaranteeTerms: 'El retoque gratis es del mismo servicio, con cita previa y dentro de los días indicados. Los productos se cambian sin abrir y en su empaque original.',
  notificationEmail: '',
}

// Artículos de ejemplo de una web nueva. Las fotos están en public/catalogo
// (fotos de Pexels: se pueden usar gratis, también para vender). La dueña las
// cambia desde el panel por las suyas.
const seedProducts = [
  { kind: 'servicio', name: 'Diseño y perfilado de cejas', category: 'Cejas', description: 'Diseñamos tus cejas según la forma de tu rostro, con pinza y cera, para una mirada limpia y natural.', price: 50000, stock: 0, durationMinutes: 45, guaranteeDays: 15, image: '/catalogo/cejas.jpg', featured: true },
  { kind: 'servicio', name: 'Pestañas por grupito', category: 'Pestañas', description: 'Pestañas por grupitos para una mirada más intensa y natural. Duran de 2 a 3 semanas con buen cuidado.', price: 90000, stock: 0, durationMinutes: 60, guaranteeDays: 7, image: '/catalogo/pestanas-grupito.jpg', featured: true },
  { kind: 'servicio', name: 'Lifting de pestañas', category: 'Pestañas', description: 'Levanta y curva tus pestañas naturales, sin extensiones. El efecto dura de 6 a 8 semanas.', price: 150000, stock: 0, durationMinutes: 60, guaranteeDays: 0, image: '/catalogo/lifting-pestanas.jpg', featured: false },
  { kind: 'servicio', name: 'Limpieza facial profunda', category: 'Facial', description: 'Limpieza, exfoliación, extracción suave y mascarilla según tu tipo de piel. Sales con la piel fresca y luminosa.', price: 180000, stock: 0, durationMinutes: 75, guaranteeDays: 0, image: '/catalogo/limpieza-facial.jpg', featured: false },
  { kind: 'producto', name: 'Jabón de avena y miel', category: 'Jabones', description: 'Limpia sin resecar y calma la piel sensible. Hecho a mano con avena, miel y aceite de coco. Barra de 110 g.', price: 25000, stock: 18, durationMinutes: 0, guaranteeDays: 0, image: '/catalogo/jabon-avena-miel.jpg', featured: false },
  { kind: 'producto', name: 'Jabón de rosa mosqueta', category: 'Jabones', description: 'Con aceite de rosa mosqueta y pétalos secos. Hidrata y deja un aroma suave y floral. Barra de 110 g.', price: 27500, stock: 12, durationMinutes: 0, guaranteeDays: 0, image: '/catalogo/jabon-rosa-mosqueta.jpg', featured: true },
  { kind: 'producto', name: 'Jabón de coco y oliva', category: 'Jabones', description: 'Espuma cremosa para todo el cuerpo, con aceite de coco y de oliva. Ideal para todos los días. Barra de 110 g.', price: 25000, stock: 15, durationMinutes: 0, guaranteeDays: 0, image: '/catalogo/jabon-coco-oliva.jpg', featured: false },
  { kind: 'producto', name: 'Exfoliante de café', category: 'Cuerpo', description: 'Café molido, azúcar y aceite de coco para quitar la piel muerta y dejarla suave. Úsalo 2 veces por semana. Frasco de 200 g.', price: 45000, originalPrice: 50000, stock: 10, durationMinutes: 0, guaranteeDays: 0, image: '/catalogo/exfoliante-cafe.jpg', featured: false },
  { kind: 'producto', name: 'Mantequilla corporal de karité', category: 'Cuerpo', description: 'Nutrición profunda para la piel seca, con manteca de karité y cacao. Se absorbe rápido y no deja la piel grasosa. Frasco de 200 g.', price: 55000, stock: 9, durationMinutes: 0, guaranteeDays: 7, image: '/catalogo/mantequilla-karite.jpg', featured: true },
  { kind: 'producto', name: 'Aceite corporal de almendras', category: 'Cuerpo', description: 'Aceite de almendras dulces con vitamina E para después del baño. Deja la piel suave y con brillo natural. Frasco de 100 ml.', price: 60000, stock: 8, durationMinutes: 0, guaranteeDays: 7, image: '/catalogo/aceite-almendras.jpg', featured: false },
  { kind: 'producto', name: 'Bálsamo labial de rosa', category: 'Labios', description: 'Repara y protege los labios resecos con manteca de karité y aceite de rosa. Lata de 15 g.', price: 20000, stock: 20, durationMinutes: 0, guaranteeDays: 0, image: '/catalogo/balsamo-labial.jpg', featured: false },
]

function pad(value: number, length = 2) {
  return String(value).padStart(length, '0')
}

/** Folio con el mismo espíritu que usa Alexander Perfiles: prefijo + fecha
 * de emisión (DDMMAAAA) + un número corto, para que sea legible de un
 * vistazo y no se repita entre documentos. */
function makeFolio(prefix: string) {
  const now = new Date()
  const fecha = `${pad(now.getDate())}${pad(now.getMonth() + 1)}${now.getFullYear()}`
  // 6 dígitos: con 4 había 1 en 10.000 de repetir folio el mismo día y
  // el pedido fallaba por la restricción UNIQUE.
  const rand = pad(Math.floor(Math.random() * 1_000_000), 6)
  return `${prefix}-${fecha}-${rand}`
}

// Los productos de ejemplo se ponen UNA sola vez (tienda nueva). Antes, si
// la dueña borraba todos sus productos, los de ejemplo volvían a salir.
let seeded = false
// Mantenimiento (textos por defecto + limpieza de papelera): antes se hacía en
// CADA carga de la tienda y del panel, y eso sumaba varias consultas lentas a
// Neon cada vez (con la base recién despertada, el panel llegaba a colgarse).
// Ahora se hace como máximo una vez cada 6 horas por instancia del Worker.
const MAINTENANCE_MS = 6 * 60 * 60 * 1000
let seededAt = 0
let cleanedAt = 0

async function ensureSeededThrottled() {
  if (Date.now() - seededAt < MAINTENANCE_MS) return
  await ensureSeeded()
  seededAt = Date.now()
}

async function cleanupThrottled() {
  if (Date.now() - cleanedAt < MAINTENANCE_MS) return
  cleanedAt = Date.now()
  await cleanupExpired()
}

async function ensureSeeded() {
  if (seeded) return
  await db.insert(content).values(Object.entries(defaultContent).map(([key, value]) => ({ key, value }))).onConflictDoNothing()
  const [flag] = await db.select().from(content).where(eq(content.key, 'productsSeeded')).limit(1)
  if (!flag) {
    const existing = await db.select({ count: sql<number>`count(*)` }).from(products)
    if (Number(existing[0]?.count ?? 0) === 0) await db.insert(products).values(seedProducts as any)
    await db.insert(content).values({ key: 'productsSeeded', value: '1' }).onConflictDoNothing()
  }
  seeded = true
}

// ───────────────────────────────────────────────────────────────────────
// ESQUEMA — las tablas nuevas se crean solas la primera vez que arranca el
// Worker (no hace falta correr migraciones a mano en Neon). Si ya existen,
// solo se hace una consulta rápida (una vez por instancia).
// ───────────────────────────────────────────────────────────────────────
let schemaReady: Promise<void> | null = null
function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      // Sube el número si agregas otra tabla/columna aquí.
      const result = await db.execute(sql`select
        (select count(*) from information_schema.tables where table_schema = current_schema() and table_name in ('push_subscriptions', 'purchases', 'expenses'))
        + (select count(*) from information_schema.columns where table_schema = current_schema() and ((table_name = 'invoices' and column_name = 'deleted_at') or (table_name = 'products' and column_name in ('cost', 'original_price', 'images', 'guarantee_days', 'options')) or (table_name = 'purchases' and column_name = 'option_id') or (table_name = 'orders' and column_name = 'access_token') or (table_name = 'appointments' and column_name in ('access_token', 'guarantee_days')))) as n`)
      const rows = ((result as unknown as { rows?: Array<{ n: number | string }> }).rows ?? (result as unknown as Array<{ n: number | string }>)) || []
      if (Number(rows[0]?.n ?? 0) >= 13) return
      await db.execute(sql`ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp`)
      await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "cost" integer NOT NULL DEFAULT 0`)
      await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "original_price" integer NOT NULL DEFAULT 0`)
      await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "images" jsonb NOT NULL DEFAULT '[]'::jsonb`)
      await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "options" jsonb NOT NULL DEFAULT '[]'::jsonb`)
      // «Mis citas y pedidos» (clave secreta) y días de retoque o de cambio.
      await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "guarantee_days" integer NOT NULL DEFAULT 0`)
      await db.execute(sql`ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "access_token" text NOT NULL DEFAULT ''`)
      await db.execute(sql`ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "access_token" text NOT NULL DEFAULT ''`)
      await db.execute(sql`ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "guarantee_days" integer NOT NULL DEFAULT 0`)
      await db.execute(sql`CREATE TABLE IF NOT EXISTS "purchases" ("id" serial PRIMARY KEY, "product_id" integer NOT NULL, "product_name" text NOT NULL, "fund" text NOT NULL DEFAULT 'capital', "quantity" integer NOT NULL, "unit_cost" integer NOT NULL, "total_cost" integer NOT NULL, "remaining_quantity" integer NOT NULL, "notes" text NOT NULL DEFAULT '', "created_at" timestamp NOT NULL DEFAULT now())`)
      await db.execute(sql`ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "option_id" integer NOT NULL DEFAULT 0`)
      await db.execute(sql`CREATE TABLE IF NOT EXISTS "expenses" ("id" serial PRIMARY KEY, "type" text NOT NULL DEFAULT 'negocio', "description" text NOT NULL, "amount" integer NOT NULL, "created_at" timestamp NOT NULL DEFAULT now())`)
      await db.execute(sql`CREATE TABLE IF NOT EXISTS "push_subscriptions" ("id" serial PRIMARY KEY, "endpoint" text NOT NULL UNIQUE, "p256dh" text NOT NULL, "auth" text NOT NULL, "label" text NOT NULL DEFAULT '', "created_at" timestamp NOT NULL DEFAULT now())`)
    })().catch((error) => {
      schemaReady = null // se reintenta en la próxima petición
      throw error
    })
  }
  return schemaReady
}

async function requireAdmin() {
  const ok = await verifySession()
  if (!ok) throw new Error('Debes iniciar sesión para continuar.')
  await ensureSchema() // la columna invoices.deleted_at tiene que existir antes de leer facturas
}

// Fecha de hoy (YYYY-MM-DD) en República Dominicana (UTC-4, sin horario
// de verano). El Worker corre en UTC: sin esto, después de las 8 p. m.
// "hoy" ya sería mañana.
function todayInDR() {
  return new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

const clean = (value: unknown, max = 300) => String(value ?? '').trim().slice(0, max)

const ORDER_STATUSES = ['Pendiente', 'Preparando', 'Enviado', 'Entregado', 'Cancelado']
const APPOINTMENT_STATUSES = ['Pendiente', 'Confirmada', 'Completada', 'Cancelada']
const PAYMENT_STATUSES = ['Pendiente', 'Pagado', 'Reembolsado']
function checkStatus(status: string, paymentStatus: string, allowed: string[]) {
  if (!allowed.includes(status) || !PAYMENT_STATUSES.includes(paymentStatus)) throw new Error('Estado no válido.')
}

// Claves del contenido que son configuración privada y no deben llegar
// a la tienda pública (cualquiera podría leerlas en el navegador).
const PRIVATE_CONTENT_KEYS = ['notificationEmail', 'vapidKeys', 'productsSeeded', 'capitalInicial', 'reinvestPercent']

// «Textos de la web» que el plan actual no usa (ver CLAVES_POR_FUNCION en
// plan.ts). No se borran: solo se esconden y no se pueden cambiar mientras
// el plan no los incluya; al subir de plan vuelven a salir como estaban.
const contentKeyAllowed = (key: string) => {
  const funcion: Funcion | undefined = CLAVES_POR_FUNCION[key]
  return !funcion || puede(currentPlan().plan, funcion)
}

// ───────────────────────────────────────────────────────────────────────
// INVENTARIO Y LOTES (FIFO) — igual que en JB Tech Store.
// Cada compra ("Reponer") es un lote con su costo. Al vender, sale primero
// del lote más viejo que todavía tenga unidades. Si el producto tiene opciones,
// cada una lleva sus propias unidades, sus lotes y su costo.
// ───────────────────────────────────────────────────────────────────────
type OrderItem = { id: number; optionId?: number; name: string; price: number; quantity: number; cost?: number; reinvCost?: number; reinvQty?: number; guaranteeDays?: number }
/** Días de retoque o de cambio: entero de 0 a 365 (0 = no tiene). */
const cleanDays = (value: unknown) => Math.min(365, Math.max(0, Math.round(Number(value) || 0)))
/** Los días solo se guardan en la línea del pedido si los hay. */
const withDays = (days: number) => (days > 0 ? { guaranteeDays: days } : {})
const FUNDS = ['capital', 'reinversion'] as const
type Fund = (typeof FUNDS)[number]
/** Lo que costaron unas unidades vendidas, y cuánto de eso (y cuántas
 * unidades) salió de lotes pagados con el dinero para reinvertir. */
type TakenCost = { cost: number; reinv: number; reinvQty: number }

/** Línea de pedido con su costo por unidad y su parte de reinversión. */
function withCost(item: OrderItem, taken: TakenCost): OrderItem {
  const { reinvCost: _a, reinvQty: _b, ...rest } = item
  const line: OrderItem = { ...rest, cost: Math.round(taken.cost / Math.max(1, item.quantity)) }
  return taken.reinvQty > 0 ? { ...line, reinvCost: taken.reinv, reinvQty: taken.reinvQty } : line
}

async function loadProduct(productId: number) {
  const [product] = await db.select().from(products).where(eq(products.id, productId)).limit(1)
  return product
}

/** El "costo actual" del producto es el del próximo lote que se va a
 * vender. Si ya no quedan lotes con unidades, se deja como está. */
async function syncCurrentCost(productId: number, optionId = 0) {
  const [nextBatch] = await db.select({ unitCost: purchases.unitCost }).from(purchases)
    .where(and(lotsOf(productId, optionId), gt(purchases.remainingQuantity, 0)))
    .orderBy(purchases.createdAt, purchases.id).limit(1)
  if (nextBatch) await setCost(productId, optionId, nextBatch.unitCost)
}

const lotsOf = (productId: number, optionId: number) => and(eq(purchases.productId, productId), optionId ? eq(purchases.optionId, optionId) : undefined)

/** Cambia un dato de una sola opción en la misma consulta, sin pisar lo que
 * otra venta esté cambiando en las demás. */
const optionsWith = (optionId: number, change: ReturnType<typeof sql>) => sql`(select coalesce(jsonb_agg(case when (o->>'id')::int = ${optionId}::int then o || ${change} else o end order by n), '[]'::jsonb) from jsonb_array_elements(${products.options}) with ordinality as t(o, n))`

async function setCost(productId: number, optionId: number, cost: number) {
  await db.update(products).set(optionId
    // El costo del producto es el de su primera opción, igual que su precio.
    ? { options: optionsWith(optionId, sql`jsonb_build_object('cost', ${cost}::int)`), cost: sql`case when (${products.options}->0->>'id')::int = ${optionId}::int then ${cost}::int else ${products.cost} end` }
    : { cost }).where(eq(products.id, productId))
}

/** Suma o resta unidades: a la opción y al total del producto. */
async function changeStock(productId: number, optionId: number, delta: number) {
  await db.update(products).set({
    stock: sql`greatest(0, ${products.stock} + ${delta}::int)`,
    ...(optionId ? { options: optionsWith(optionId, sql`jsonb_build_object('stock', greatest(0, (o->>'stock')::int + ${delta}::int))`) } : {}),
  }).where(eq(products.id, productId))
}

// Consume del lote más viejo primero. Si no hay suficientes unidades en
// lotes (ej. existencias de antes de registrar compras), lo que falte usa
// el costo actual del producto, como dinero del negocio.
async function consumeFifoCost(product: typeof products.$inferSelect, option: Opcion | null, quantity: number): Promise<TakenCost> {
  let remaining = quantity
  const taken: TakenCost = { cost: 0, reinv: 0, reinvQty: 0 }
  const batches = await db.select().from(purchases)
    .where(and(lotsOf(product.id, option?.id ?? 0), gt(purchases.remainingQuantity, 0)))
    .orderBy(purchases.createdAt, purchases.id)
  for (const batch of batches) {
    if (remaining <= 0) break
    const take = Math.min(remaining, batch.remainingQuantity)
    taken.cost += take * batch.unitCost
    if (batch.fund === 'reinversion') { taken.reinv += take * batch.unitCost; taken.reinvQty += take }
    remaining -= take
    await db.update(purchases).set({ remainingQuantity: batch.remainingQuantity - take }).where(eq(purchases.id, batch.id))
  }
  if (remaining > 0) taken.cost += remaining * (option ? option.cost ?? 0 : product.cost)
  await syncCurrentCost(product.id, option?.id)
  return taken
}

/** Devuelve unidades a los lotes de los que salieron (el reverso de
 * consumeFifoCost): primero al lote más nuevo que ya se había empezado a
 * vender. Las `reinvQty` vuelven a lotes del dinero para reinvertir. */
async function returnToFifo(productId: number, optionId: number, quantity: number, reinvQty = 0) {
  const batches = await db.select().from(purchases)
    .where(and(lotsOf(productId, optionId), lt(purchases.remainingQuantity, purchases.quantity)))
    .orderBy(desc(purchases.createdAt), desc(purchases.id))
  const put = new Map<number, number>()
  const fill = (list: typeof batches, amount: number) => {
    let remaining = amount
    for (const batch of list) {
      if (remaining <= 0) break
      const room = batch.quantity - batch.remainingQuantity - (put.get(batch.id) ?? 0)
      if (room <= 0) continue
      const add = Math.min(room, remaining)
      put.set(batch.id, (put.get(batch.id) ?? 0) + add)
      remaining -= add
    }
    return remaining
  }
  const reinv = Math.min(quantity, Math.max(0, reinvQty))
  const left = fill(batches.filter((batch) => batch.fund === 'reinversion'), reinv) + fill(batches.filter((batch) => batch.fund !== 'reinversion'), quantity - reinv)
  fill(batches, left)
  for (const batch of batches) {
    const add = put.get(batch.id)
    if (add) await db.update(purchases).set({ remainingQuantity: batch.remainingQuantity + add }).where(eq(purchases.id, batch.id))
  }
}

/** Saca unidades del inventario (FIFO) y devuelve lo que costaron. */
async function takeStock(productId: number, optionId: number | undefined, quantity: number, label: string): Promise<TakenCost> {
  if (quantity <= 0) return { cost: 0, reinv: 0, reinvQty: 0 }
  const product = await loadProduct(productId)
  if (!product || product.kind !== 'producto') throw new Error(`El producto ${label} ya no existe.`)
  const option = opcionDe(product.options, optionId)
  if (option === undefined) throw new Error(`${label} ya no existe.`)
  const stock = option ? option.stock : product.stock
  if (stock < quantity) throw new Error(`No hay suficientes unidades de ${nombreConOpcion(product.name, option?.name)} (quedan ${stock}).`)
  const taken = await consumeFifoCost(product, option, quantity)
  await changeStock(productId, option?.id ?? 0, -quantity)
  return taken
}

/** Devuelve unidades al inventario y a sus lotes. */
async function returnStock(productId: number, optionId: number | undefined, quantity: number, reinvQty = 0) {
  if (quantity <= 0) return
  const product = await loadProduct(productId)
  if (!product || product.kind !== 'producto') return // se borró definitivamente: no hay a dónde devolver
  const option = opcionDe(product.options, optionId)
  if (option === undefined) return // esa opción se quitó: tampoco
  await returnToFifo(productId, option?.id ?? 0, quantity, reinvQty)
  await changeStock(productId, option?.id ?? 0, quantity)
  await syncCurrentCost(productId, option?.id)
}

/** Saca del inventario todas las líneas; si una falla, devuelve las que ya
 * había sacado (el driver de Neon no tiene transacciones). */
async function takeLines(lines: OrderItem[]): Promise<OrderItem[]> {
  const done: OrderItem[] = []
  try {
    for (const line of lines) done.push(withCost(line, await takeStock(line.id, line.optionId, line.quantity, line.name)))
    return done
  } catch (error) {
    for (const line of done) await returnStock(line.id, line.optionId, line.quantity, line.reinvQty ?? 0)
    throw error
  }
}

async function returnLines(lines: OrderItem[]) {
  for (const line of lines) await returnStock(line.id, line.optionId, line.quantity, line.reinvQty ?? 0)
}

// Mantiene el "Pago" del pedido/cita igual que su factura: si la factura
// queda saldada, el pedido/cita pasa a "Pagado".
async function syncSourcePayment(sourceType: string, sourceId: number, status: string) {
  const paymentStatus = status === 'Pagada' ? 'Pagado' : 'Pendiente'
  if (sourceType === 'pedido') await db.update(orders).set({ paymentStatus }).where(and(eq(orders.id, sourceId), sql`${orders.paymentStatus} <> 'Reembolsado'`))
  else await db.update(appointments).set({ paymentStatus }).where(and(eq(appointments.id, sourceId), sql`${appointments.paymentStatus} <> 'Reembolsado'`))
}

// Al marcar un pedido/cita como "Pagado" desde su lista, se registra solo
// el abono por el saldo que faltaba, para que la factura también quede
// "Pagada" y los números de cobranza cuadren.
async function settleInvoiceFor(sourceType: 'pedido' | 'cita', sourceId: number) {
  const [invoice] = await db.select().from(invoices).where(and(eq(invoices.sourceType, sourceType), eq(invoices.sourceId, sourceId))).limit(1)
  if (!invoice || invoice.status === 'Cancelada' || invoice.deletedAt) return
  const due = invoice.total - invoice.paid
  if (due <= 0) return
  await db.insert(payments).values({ folio: makeFolio('REC'), invoiceId: invoice.id, amount: due, method: 'Efectivo', note: 'Marcado como pagado desde el panel' })
  await db.update(invoices).set({ paid: invoice.total, status: 'Pagada' }).where(eq(invoices.id, invoice.id))
}

// Si se reactiva un pedido/cita cancelado, su factura (anulada sin abonos
// al cancelarlo) vuelve a estar vigente.
async function reopenInvoiceFor(sourceType: 'pedido' | 'cita', sourceId: number) {
  await db.update(invoices).set({ status: 'Pendiente' }).where(and(eq(invoices.sourceType, sourceType), eq(invoices.sourceId, sourceId), eq(invoices.status, 'Cancelada'), eq(invoices.paid, 0)))
}

// Envía una imagen a la papelera de imágenes. Si la URL no es de una foto
// que subimos nosotros (a GitHub o a R2), ej. una imagen de Unsplash de la
// semilla inicial o una URL externa pegada a mano, no hace nada.
async function trashImage(url: string, reason: string) {
  if (!url) return
  const path = imagePathFromUrl(env, url)
  if (!path) return
  await db.insert(imageTrash).values({ path, url, reason })
}

// Job de limpieza: borra definitivamente lo que lleva más de 30 días en
// papelera (productos/servicios, clientes, pedidos, citas) y, por
// separado, lo que lleva más de 30 días en la papelera de imágenes. Se
// ejecuta de forma perezosa cada vez que se abre el panel admin (mismo
// espíritu que `ensureSeeded`), así no depende de configurar un cron
// aparte para funcionar. Cada paso está aislado con try/catch para que un
// fallo puntual (ej. GitHub caído) no tumbe el resto de la limpieza.
async function cleanupExpired() {
  const cutoff = new Date(Date.now() - TRASH_MS)

  try {
    const expiredProducts = await db.select().from(products).where(and(isNotNull(products.deletedAt), lt(products.deletedAt, cutoff)))
    for (const product of expiredProducts) {
      await db.delete(products).where(eq(products.id, product.id))
      for (const url of photosOf(product)) await trashImage(url, 'Producto eliminado definitivamente tras 30 días en papelera')
    }
  } catch { /* se reintenta en el próximo acceso al panel */ }

  try { await db.delete(customers).where(and(isNotNull(customers.deletedAt), lt(customers.deletedAt, cutoff))) } catch { /* idem */ }
  try { await db.delete(orders).where(and(isNotNull(orders.deletedAt), lt(orders.deletedAt, cutoff))) } catch { /* idem */ }
  try { await db.delete(appointments).where(and(isNotNull(appointments.deletedAt), lt(appointments.deletedAt, cutoff))) } catch { /* idem */ }
  try {
    const expiredInvoices = await db.select({ id: invoices.id }).from(invoices).where(and(isNotNull(invoices.deletedAt), lt(invoices.deletedAt, cutoff)))
    if (expiredInvoices.length) {
      const ids = expiredInvoices.map((row) => row.id)
      await db.delete(payments).where(inArray(payments.invoiceId, ids))
      await db.delete(invoices).where(inArray(invoices.id, ids))
    }
  } catch { /* idem */ }

  try {
    const expiredImages = await db.select().from(imageTrash).where(lt(imageTrash.deletedAt, cutoff))
    for (const image of expiredImages) {
      try { await deleteImage(env, image.path) } catch { /* si GitHub o R2 fallan, se reintenta luego: la fila no se borra */ continue }
      await db.delete(imageTrash).where(eq(imageTrash.id, image.id))
    }
  } catch { /* idem */ }
}

// Antes de cancelar/eliminar un pedido o una cita, revisa su factura
// relacionada (sección 3 del pedido de mejoras):
//  - Sin factura, o factura ya cancelada: no hay nada que sincronizar.
//  - Factura sin abonos: se cancela automáticamente junto con el pedido/cita.
//  - Factura con abonos: se exige confirmación especial (`force`) y, si se
//    confirma, el pedido/cita igual se cancela/elimina pero la factura NO
//    se toca, para conservar el historial financiero intacto.
async function checkInvoiceForCancel(sourceType: 'pedido' | 'cita', sourceId: number, force: boolean) {
  const [invoice] = await db.select().from(invoices).where(and(eq(invoices.sourceType, sourceType), eq(invoices.sourceId, sourceId))).limit(1)
  if (!invoice) return null
  if (invoice.status === 'Cancelada') return invoice
  if (invoice.paid > 0) {
    if (!force) throw new Error(`Este registro tiene una factura relacionada (${invoice.folio}) con abonos ya registrados. Confirma de nuevo para continuar: el pedido/cita se cancelará pero la factura y su historial de pagos se conservarán intactos.`)
    return invoice
  }
  await db.update(invoices).set({ status: 'Cancelada' }).where(eq(invoices.id, invoice.id))
  return { ...invoice, status: 'Cancelada' }
}

// Al mandar un pedido/cita a la papelera, su factura (si no tiene abonos)
// se va con él; al restaurarlo vuelve, y al borrarlo definitivamente se
// borra también. Una factura con abonos se queda en Cobros.
async function trashInvoiceWith(invoice: { id: number; paid: number } | null) {
  if (invoice && invoice.paid === 0) await db.update(invoices).set({ deletedAt: new Date() }).where(eq(invoices.id, invoice.id))
}
async function restoreInvoiceOf(sourceType: 'pedido' | 'cita', sourceId: number) {
  await db.update(invoices).set({ deletedAt: null }).where(and(eq(invoices.sourceType, sourceType), eq(invoices.sourceId, sourceId)))
}
async function purgeInvoiceOf(sourceType: 'pedido' | 'cita', sourceId: number) {
  const rows = await db.select({ id: invoices.id }).from(invoices).where(and(eq(invoices.sourceType, sourceType), eq(invoices.sourceId, sourceId), isNotNull(invoices.deletedAt)))
  if (!rows.length) return
  const ids = rows.map((row) => row.id)
  await db.delete(payments).where(inArray(payments.invoiceId, ids))
  await db.delete(invoices).where(inArray(invoices.id, ids))
}

async function findOrCreateCustomer(data: { name: string; email?: string; phone: string; address?: string }) {
  if (data.email) {
    const [existing] = await db.select().from(customers).where(and(sql`lower(${customers.email}) = ${data.email.toLowerCase()}`, isNull(customers.deletedAt))).limit(1)
    if (existing) return existing
  }
  const [existingByPhone] = data.phone ? await db.select().from(customers).where(and(eq(customers.phone, data.phone), isNull(customers.deletedAt))).limit(1) : []
  if (existingByPhone) return existingByPhone
  const [created] = await db.insert(customers).values({ name: data.name, email: data.email || '', phone: data.phone, address: data.address || '' }).returning()
  return created
}

// ───────────────────────────────────────────────────────────────────────
// SESIÓN
// ───────────────────────────────────────────────────────────────────────
export const login = createServerFn({ method: 'POST' })
  .inputValidator((data: { password: string }) => data)
  .handler(async ({ data }) => {
    const ok = await verifyPassword(String(data.password ?? ''))
    if (!ok) {
      // Una pequeña pausa hace muy lento probar contraseñas al azar.
      await new Promise((resolve) => setTimeout(resolve, 900))
      throw new Error('Contraseña incorrecta.')
    }
    await createSession()
    return true
  })

export const logout = createServerFn({ method: 'POST' }).handler(async () => {
  clearSession()
  return true
})

export const checkSession = createServerFn({ method: 'GET' }).handler(async () => {
  return verifySession()
})

/** Plan de esta petición y si la web está en modo demo (para la barrita de la demo). */
export const getPlanInfo = createServerFn({ method: 'GET' }).handler(async () => currentPlan())

// ───────────────────────────────────────────────────────────────────────
// TIENDA PÚBLICA
// ───────────────────────────────────────────────────────────────────────
export const getStorefront = createServerFn({ method: 'GET' }).handler(async () => {
  await ensureSchema() // las columnas nuevas de products tienen que existir antes de leerlas
  await ensureSeededThrottled()
  const [productRows, contentRows] = await Promise.all([
    db.select().from(products).where(and(eq(products.active, true), isNull(products.deletedAt))).orderBy(desc(products.featured), products.id),
    db.select().from(content),
  ])
  const publicContent = contentRows.filter((item) => !PRIVATE_CONTENT_KEYS.includes(item.key) && contentKeyAllowed(item.key))
  // La tienda pública nunca recibe el costo (lo que pagó la dueña). Sin
  // «retoque» en el plan, tampoco los días de retoque o de cambio.
  const conRetoque = puede(currentPlan().plan, 'retoque')
  // Sin «opciones» en el plan sale solo la primera (su precio es el del producto).
  const conOpciones = puede(currentPlan().plan, 'opciones')
  const publicProducts = productRows.map(({ cost: _cost, options, ...product }) => ({
    ...product,
    guaranteeDays: conRetoque ? product.guaranteeDays : 0,
    originalPrice: options.length ? 0 : product.originalPrice,
    options: conOpciones ? options.map(({ cost: _optionCost, ...option }) => option) : [],
  }))
  return { products: publicProducts, content: Object.fromEntries(publicContent.map((item) => [item.key, item.value])), ...currentPlan() }
})

export const createOrder = createServerFn({ method: 'POST' })
  .inputValidator((data: { name: string; phone: string; email: string; address: string; items: CartLine[] }) => data)
  .handler(async ({ data }) => {
    requirePlan('carrito')
    await ensureSchema()
    data = { ...data, name: clean(data.name, 120), phone: clean(data.phone, 40), email: clean(data.email, 160), address: clean(data.address, 400) }
    if (!data.name || !data.phone || !Array.isArray(data.items) || !data.items.length) throw new Error('Completa todos los datos del pedido.')
    // Junta líneas repetidas y rechaza cantidades raras (0, negativas o
    // con decimales), que antes podían dar un total negativo.
    const wanted = new Map<string, { productId: number; optionId: number; quantity: number }>()
    for (const item of data.items) {
      const quantity = Number(item.quantity)
      const productId = Number(item.productId)
      if (!Number.isInteger(productId) || productId < 1) throw new Error('Uno de los productos de tu bolsa ya no está disponible. Revisa tu bolsa.')
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error(`Revisa la cantidad de ${clean(item.name, 80)}.`)
      const optionId = Math.max(0, Math.trunc(Number(item.optionId)) || 0)
      const key = claveDe(productId, optionId)
      wanted.set(key, { productId, optionId, quantity: (wanted.get(key)?.quantity ?? 0) + quantity })
    }
    const productRows = await db.select().from(products).where(and(inArray(products.id, [...wanted.values()].map((item) => item.productId)), isNull(products.deletedAt), eq(products.active, true)))
    const calculated = [...wanted.values()].map(({ productId, optionId, quantity }) => {
      const row = productRows.find((item) => item.id === productId)
      const option = opcionDe(row?.options, optionId)
      if (row?.options.length && !optionId) throw new Error(`${row.name} ahora tiene varias opciones. Quítalo de tu bolsa y escoge cuál quieres.`)
      const product = row && option !== undefined && (option || !optionId) ? { ...row, name: nombreConOpcion(row.name, option?.name), price: option?.price ?? row.price, stock: option?.stock ?? row.stock } : null
      if (!product || product.kind !== 'producto') throw new Error('Uno de los productos de tu bolsa ya no está disponible. Revisa tu bolsa.')
      // Sin precio («Precio a consultar») no se pide por la web: se pregunta por WhatsApp.
      if (product.price <= 0) throw new Error(`${product.name} no tiene precio todavía. Pregúntanos por WhatsApp.`)
      if (product.stock < quantity) throw new Error(product.stock > 0 ? `Solo quedan ${product.stock} de ${product.name}.` : `${product.name} se agotó.`)
      return { id: product.id, ...(option ? { optionId: option.id } : {}), name: product.name, price: product.price, quantity, ...withDays(puede(currentPlan().plan, 'retoque') ? product.guaranteeDays : 0) }
    })
    const total = calculated.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const customer = await findOrCreateCustomer(data)
    const orderNumber = makeFolio('PED')
    const createdAt = new Date()

    // El driver HTTP de Neon no soporta transacciones interactivas, así que
    // estas operaciones se hacen en secuencia en vez de dentro de una tx.
    // Sale del inventario por lotes (FIFO) y cada línea guarda lo que costó.
    const items = await takeLines(calculated)
    // Clave para «Mis citas y pedidos». Se crea siempre (así, si la web sube
    // de plan, lo de antes también se puede seguir).
    const accessToken = newAccessToken()
    let order: typeof orders.$inferSelect
    try {
      [order] = await db.insert(orders).values({ orderNumber, customerId: customer.id, customerName: data.name, email: data.email, phone: data.phone, address: data.address, items, total, createdAt, accessToken }).returning()
    } catch (error) {
      await returnLines(items)
      throw error
    }
    await db.insert(invoices).values({
      folio: makeFolio('FAC'),
      sourceType: 'pedido',
      sourceId: order.id,
      customerId: customer.id,
      customerName: data.name,
      phone: data.phone,
      concept: `Pedido ${orderNumber} — ${calculated.length} artículo(s)`,
      total,
    })

    // Correo y aviso al teléfono AL MISMO TIEMPO (la clienta espera menos).
    // Si alguno falla, el pedido ya quedó guardado igual: nunca se le
    // muestra error a la clienta.
    const units = calculated.reduce((sum, item) => sum + item.quantity, 0)
    const names = calculated.map((item) => `${item.quantity}× ${item.name}`).join(', ')
    await Promise.allSettled([
      (async () => {
        if (!puede(currentPlan().plan, 'correo')) return
        const [notificationRow] = await db.select().from(content).where(eq(content.key, 'notificationEmail')).limit(1)
        if (notificationRow?.value) await sendOrderNotificationEmail(env, notificationRow.value, { orderNumber, createdAt, customerName: data.name, email: data.email, phone: data.phone, address: data.address, total, items: calculated })
      })(),
      notifyAdmins({
        title: `🛍️ Nuevo pedido · ${formatMoney(total)}`,
        body: `${data.name} pidió ${units} ${units === 1 ? 'artículo' : 'artículos'}: ${names}`.slice(0, 220),
        url: '/admin?tab=pedidos',
        tag: orderNumber,
      }),
    ])

    return { orderNumber, total, orderId: order.id, token: accessToken }
  })

export const createAppointment = createServerFn({ method: 'POST' })
  .inputValidator((data: { name: string; phone: string; email: string; serviceId: number; date: string; time: string; notes: string }) => data)
  .handler(async ({ data }) => {
    requirePlan('citas')
    await ensureSchema()
    data = { ...data, name: clean(data.name, 120), phone: clean(data.phone, 40), email: clean(data.email, 160), notes: clean(data.notes, 600), date: clean(data.date, 10), time: clean(data.time, 5) }
    data.serviceId = Number(data.serviceId)
    if (!data.name || !data.phone || !Number.isInteger(data.serviceId) || data.serviceId < 1 || !data.date || !data.time) throw new Error('Completa todos los datos de la cita.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !/^\d{2}:\d{2}$/.test(data.time)) throw new Error('Revisa la fecha y la hora de la cita.')
    if (data.date < todayInDR()) throw new Error('Elige una fecha de hoy en adelante.')
    const [service] = await db.select().from(products).where(and(eq(products.id, data.serviceId), isNull(products.deletedAt), eq(products.active, true))).limit(1)
    if (!service || service.kind !== 'servicio') throw new Error('El servicio seleccionado ya no está disponible.')
    const customer = await findOrCreateCustomer(data)
    const appointmentNumber = makeFolio('CITA')
    const createdAt = new Date()

    const accessToken = newAccessToken()
    const guaranteeDays = puede(currentPlan().plan, 'retoque') ? service.guaranteeDays : 0
    const [appointment] = await db.insert(appointments).values({ appointmentNumber, customerId: customer.id, customerName: data.name, phone: data.phone, email: data.email, serviceId: service.id, serviceName: service.name, price: service.price, date: data.date, time: data.time, notes: data.notes, createdAt, guaranteeDays, accessToken }).returning()
    await db.insert(invoices).values({
      folio: makeFolio('FAC'),
      sourceType: 'cita',
      sourceId: appointment.id,
      customerId: customer.id,
      customerName: data.name,
      phone: data.phone,
      concept: `${service.name} — cita del ${data.date} ${data.time}`,
      total: service.price,
    })

    await Promise.allSettled([
      (async () => {
        if (!puede(currentPlan().plan, 'correo')) return
        const [notificationRow] = await db.select().from(content).where(eq(content.key, 'notificationEmail')).limit(1)
        if (notificationRow?.value) await sendAppointmentNotificationEmail(env, notificationRow.value, { appointmentNumber, createdAt, customerName: data.name, phone: data.phone, email: data.email, serviceName: service.name, price: service.price, date: data.date, time: data.time, notes: data.notes })
      })(),
      notifyAdmins({
        title: `📅 Nueva cita · ${service.name}`,
        body: `${data.name} agendó para el ${prettyDateEs(data.date)} a las ${prettyTimeEs(data.time)}.`.slice(0, 220),
        url: '/admin?tab=citas',
        tag: appointmentNumber,
      }),
    ])

    return { appointmentNumber, appointmentId: appointment.id, token: accessToken }
  })

// ───────────────────────────────────────────────────────────────────────
// MIS CITAS Y PEDIDOS — el teléfono de la clienta guarda el número de cada
// cita y pedido con su clave secreta. Con eso ve cómo va (sin contraseña) y,
// mientras no esté confirmado, cambia la fecha de su cita, devuelve su
// pedido a la bolsa para cambiarlo, o cancela.
// ───────────────────────────────────────────────────────────────────────
function newAccessToken() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

type HistoryKey = { number: string; token: string }
const cleanKeys = (list: unknown): HistoryKey[] => (Array.isArray(list) ? list : [])
  .map((item) => ({ number: String((item as HistoryKey)?.number || '').slice(0, 40), token: String((item as HistoryKey)?.token || '').slice(0, 64) }))
  .filter((item) => item.number && item.token.length >= 32)
  .slice(0, 30)

const invoicesFor = async (sourceType: 'pedido' | 'cita', ids: number[]) => ids.length
  ? db.select({ sourceId: invoices.sourceId, paid: invoices.paid, status: invoices.status }).from(invoices).where(and(eq(invoices.sourceType, sourceType), inArray(invoices.sourceId, ids)))
  : []

export const getMyHistory = createServerFn({ method: 'POST' })
  .inputValidator((data: { orders: HistoryKey[]; appointments: HistoryKey[] }) => ({ orders: cleanKeys(data?.orders), appointments: cleanKeys(data?.appointments) }))
  .handler(async ({ data }) => {
    requirePlan('historial')
    await ensureSchema()
    const [orderRows, appointmentRows] = await Promise.all([
      data.orders.length ? db.select().from(orders).where(and(inArray(orders.orderNumber, data.orders.map((key) => key.number)), isNull(orders.deletedAt))) : [],
      data.appointments.length ? db.select().from(appointments).where(and(inArray(appointments.appointmentNumber, data.appointments.map((key) => key.number)), isNull(appointments.deletedAt))) : [],
    ])
    const myOrders = orderRows.filter((row) => row.accessToken && data.orders.some((key) => key.number === row.orderNumber && key.token === row.accessToken))
    const myAppointments = appointmentRows.filter((row) => row.accessToken && data.appointments.some((key) => key.number === row.appointmentNumber && key.token === row.accessToken))
    const [orderInvoices, appointmentInvoices] = await Promise.all([invoicesFor('pedido', myOrders.map((row) => row.id)), invoicesFor('cita', myAppointments.map((row) => row.id))])
    const ids = [...new Set([...myOrders.flatMap((row) => row.items.map((item) => item.id)), ...myAppointments.map((row) => row.serviceId ?? 0)])].filter(Boolean)
    const productRows = ids.length ? await db.select({ id: products.id, image: products.image, options: products.options }).from(products).where(inArray(products.id, ids)) : []
    const imageOf = (id: number | null, optionId?: number) => { const row = productRows.find((item) => item.id === id); return (optionId && opcionDe(row?.options, optionId)?.image) || row?.image || '' }
    const paidOn = (list: Array<{ sourceId: number; paid: number }>, id: number) => list.filter((row) => row.sourceId === id).reduce((sum, row) => sum + row.paid, 0)
    return {
      // Al cliente nunca se le manda el costo.
      orders: myOrders.sort((a, b) => +b.createdAt - +a.createdAt).map((row) => ({
        number: row.orderNumber,
        createdAt: row.createdAt.toISOString(),
        status: row.status,
        paymentStatus: row.paymentStatus,
        total: row.total,
        canChange: row.status === 'Pendiente' && row.paymentStatus === 'Pendiente' && paidOn(orderInvoices, row.id) === 0,
        items: row.items.map((item) => ({ productId: item.id, optionId: item.optionId, name: item.name, price: item.price, quantity: item.quantity, image: imageOf(item.id, item.optionId), guaranteeDays: item.guaranteeDays ?? 0 })),
      })),
      appointments: myAppointments.sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)).map((row) => ({
        number: row.appointmentNumber,
        createdAt: row.createdAt.toISOString(),
        status: row.status,
        paymentStatus: row.paymentStatus,
        serviceId: row.serviceId,
        serviceName: row.serviceName,
        image: imageOf(row.serviceId),
        price: row.price,
        date: row.date,
        time: row.time,
        guaranteeDays: row.guaranteeDays,
        canMove: row.status === 'Pendiente',
        canCancel: row.status === 'Pendiente' && row.paymentStatus === 'Pendiente' && paidOn(appointmentInvoices, row.id) === 0,
      })),
    }
  })

/** La clienta cancela su pedido (para cambiarlo o porque ya no lo quiere).
 * Solo si sigue pendiente y sin abonos. Sus unidades vuelven al inventario. */
export const cancelMyOrder = createServerFn({ method: 'POST' })
  .inputValidator((data: HistoryKey) => cleanKeys([data])[0] ?? { number: '', token: '' })
  .handler(async ({ data }) => {
    requirePlan('historial')
    if (!data.number) throw new Error('No encontramos ese pedido.')
    await ensureSchema()
    const [order] = await db.select().from(orders).where(and(eq(orders.orderNumber, data.number), isNull(orders.deletedAt))).limit(1)
    if (!order || !order.accessToken || order.accessToken !== data.token) throw new Error('No encontramos ese pedido.')
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.sourceType, 'pedido'), eq(invoices.sourceId, order.id))).limit(1)
    if (order.status === 'Cancelado') throw new Error('Este pedido ya está cancelado.')
    if (order.status !== 'Pendiente' || order.paymentStatus !== 'Pendiente' || (invoice?.paid ?? 0) > 0) throw new Error('Este pedido ya está en camino o tiene un pago, así que no se puede cambiar desde aquí. Escríbenos por WhatsApp y te ayudamos.')
    // Primero se marca como cancelado (solo si seguía pendiente): así, si se
    // toca dos veces, las unidades no vuelven dos veces.
    const [updated] = await db.update(orders).set({ status: 'Cancelado' }).where(and(eq(orders.id, order.id), eq(orders.status, 'Pendiente'), eq(orders.paymentStatus, 'Pendiente'))).returning()
    if (!updated) throw new Error('Este pedido ya cambió. Recarga la página.')
    await returnLines(order.items as OrderItem[])
    if (invoice && invoice.status !== 'Cancelada' && invoice.paid === 0) await db.update(invoices).set({ status: 'Cancelada' }).where(eq(invoices.id, invoice.id))
    try { await notifyAdmins({ title: '↩️ Pedido cancelado por la clienta', body: `${order.customerName} canceló el pedido ${order.orderNumber} (${formatMoney(order.total)}) desde la web. Sus unidades volvieron al inventario.`.slice(0, 220), url: '/admin?tab=pedidos', tag: `${order.orderNumber}-cancelado` }) } catch { /* sin aviso */ }
    return { items: order.items.map((item) => ({ productId: item.id, optionId: item.optionId, name: item.name, quantity: item.quantity })) }
  })

/** Hora de RD para las notas que deja la clienta. */
const stampDR = () => new Intl.DateTimeFormat('es-DO', { timeZone: 'America/Santo_Domingo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date())

async function loadMyAppointment(key: HistoryKey) {
  if (!key.number) throw new Error('No encontramos esa cita.')
  await ensureSchema()
  const [appointment] = await db.select().from(appointments).where(and(eq(appointments.appointmentNumber, key.number), isNull(appointments.deletedAt))).limit(1)
  if (!appointment || !appointment.accessToken || appointment.accessToken !== key.token) throw new Error('No encontramos esa cita.')
  if (appointment.status === 'Cancelada') throw new Error('Esta cita ya está cancelada.')
  return appointment
}

/** La clienta cancela su cita. Solo si nadie la ha confirmado y no tiene abonos. */
export const cancelMyAppointment = createServerFn({ method: 'POST' })
  .inputValidator((data: HistoryKey) => cleanKeys([data])[0] ?? { number: '', token: '' })
  .handler(async ({ data }) => {
    requirePlan('historial')
    const appointment = await loadMyAppointment(data)
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.sourceType, 'cita'), eq(invoices.sourceId, appointment.id))).limit(1)
    if (appointment.status !== 'Pendiente' || appointment.paymentStatus !== 'Pendiente' || (invoice?.paid ?? 0) > 0) throw new Error('Esta cita ya está confirmada o tiene un abono, así que no se puede cancelar desde aquí. Escríbenos por WhatsApp y te ayudamos.')
    const notes = `${appointment.notes ? `${appointment.notes}\n` : ''}Cancelada por la clienta desde la web (${stampDR()}).`.slice(0, 1200)
    const [updated] = await db.update(appointments).set({ status: 'Cancelada', notes }).where(and(eq(appointments.id, appointment.id), eq(appointments.status, 'Pendiente'))).returning()
    if (!updated) throw new Error('Esta cita ya cambió. Recarga la página.')
    if (invoice && invoice.status !== 'Cancelada' && invoice.paid === 0) await db.update(invoices).set({ status: 'Cancelada' }).where(eq(invoices.id, invoice.id))
    try { await notifyAdmins({ title: '↩️ Cita cancelada por la clienta', body: `${appointment.customerName} canceló ${appointment.serviceName} del ${prettyDateEs(appointment.date)} a las ${prettyTimeEs(appointment.time)}.`.slice(0, 220), url: '/admin?tab=citas', tag: `${appointment.appointmentNumber}-cancelada` }) } catch { /* sin aviso */ }
    return true
  })

/** La clienta cambia la fecha u hora de su cita mientras no esté confirmada. */
export const moveMyAppointment = createServerFn({ method: 'POST' })
  .inputValidator((data: HistoryKey & { date: string; time: string }) => ({ ...(cleanKeys([data])[0] ?? { number: '', token: '' }), date: clean(data?.date, 10), time: clean(data?.time, 5) }))
  .handler(async ({ data }) => {
    requirePlan('historial')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !/^\d{2}:\d{2}$/.test(data.time)) throw new Error('Revisa la fecha y la hora.')
    if (data.date < todayInDR()) throw new Error('Elige una fecha de hoy en adelante.')
    const appointment = await loadMyAppointment(data)
    if (appointment.status !== 'Pendiente') throw new Error('Esta cita ya está confirmada, así que no se puede cambiar desde aquí. Escríbenos por WhatsApp y te ayudamos.')
    if (appointment.date === data.date && appointment.time === data.time) return true
    const before = `${prettyDateEs(appointment.date)} a las ${prettyTimeEs(appointment.time)}`
    const notes = `${appointment.notes ? `${appointment.notes}\n` : ''}Cambiada por la clienta desde la web (${stampDR()}). Antes: ${before}`.slice(0, 1200)
    const [updated] = await db.update(appointments).set({ date: data.date, time: data.time, notes }).where(and(eq(appointments.id, appointment.id), eq(appointments.status, 'Pendiente'))).returning()
    if (!updated) throw new Error('Esta cita ya cambió. Recarga la página.')
    await db.update(invoices).set({ concept: `${appointment.serviceName} — cita del ${data.date} ${data.time}` }).where(and(eq(invoices.sourceType, 'cita'), eq(invoices.sourceId, appointment.id)))
    try { await notifyAdmins({ title: `📅 Cita cambiada · ${appointment.serviceName}`, body: `${appointment.customerName} la movió al ${prettyDateEs(data.date)} a las ${prettyTimeEs(data.time)} (antes: ${before}).`.slice(0, 220), url: '/admin?tab=citas', tag: `${appointment.appointmentNumber}-movida` }) } catch { /* sin aviso */ }
    return true
  })

// ───────────────────────────────────────────────────────────────────────
// ADMIN — lectura
// ───────────────────────────────────────────────────────────────────────
export const getAdminData = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin()
  await ensureSchema()
  await ensureSeededThrottled()
  await cleanupThrottled()
  // Lo que el plan no incluye no se manda al panel (se esconde, no se borra:
  // al subir de plan todo vuelve a salir tal como estaba).
  const { plan, demo } = currentPlan()
  const only = <T,>(funcion: Funcion, query: () => Promise<T[]>) => (puede(plan, funcion) ? query() : Promise.resolve([] as T[]))
  const [productRows, orderRows, appointmentRows, customerRows, invoiceRows, paymentRows, contentRows, trashedProducts, trashedOrders, trashedAppointments, trashedCustomers, trashedImages, trashedInvoices, purchaseRows, expenseRows] = await Promise.all([
    db.select().from(products).where(isNull(products.deletedAt)).orderBy(desc(products.createdAt)),
    only('pedidos', () => db.select().from(orders).where(isNull(orders.deletedAt)).orderBy(desc(orders.createdAt))),
    only('citas', () => db.select().from(appointments).where(isNull(appointments.deletedAt)).orderBy(desc(appointments.date), desc(appointments.time))),
    only('clientes', () => db.select().from(customers).where(isNull(customers.deletedAt)).orderBy(desc(customers.createdAt))),
    only('cobros', () => db.select().from(invoices).where(isNull(invoices.deletedAt)).orderBy(desc(invoices.createdAt))),
    only('cobros', () => db.select().from(payments).orderBy(desc(payments.createdAt))),
    db.select().from(content),
    only('papelera', () => db.select().from(products).where(isNotNull(products.deletedAt)).orderBy(desc(products.deletedAt))),
    only('papelera', () => db.select().from(orders).where(isNotNull(orders.deletedAt)).orderBy(desc(orders.deletedAt))),
    only('papelera', () => db.select().from(appointments).where(isNotNull(appointments.deletedAt)).orderBy(desc(appointments.deletedAt))),
    only('papelera', () => db.select().from(customers).where(isNotNull(customers.deletedAt)).orderBy(desc(customers.deletedAt))),
    only('papelera', () => db.select().from(imageTrash).orderBy(desc(imageTrash.deletedAt))),
    only('papelera', () => db.select().from(invoices).where(isNotNull(invoices.deletedAt)).orderBy(desc(invoices.deletedAt))),
    only('lotes', () => db.select().from(purchases).orderBy(desc(purchases.createdAt), desc(purchases.id))),
    only('gastos', () => db.select().from(expenses).orderBy(desc(expenses.createdAt), desc(expenses.id))),
  ])

  // A cada elemento en papelera se le agrega `daysLeft`: cuántos días
  // faltan para su eliminación definitiva automática, para que el panel
  // lo muestre sin tener que recalcular la regla de los 30 días en el cliente.
  const withDaysLeft = <T extends { deletedAt: Date | string | null }>(rows: T[]) => rows.map((row) => {
    const deletedAt = new Date(row.deletedAt as string).getTime()
    const daysLeft = Math.max(0, Math.ceil((deletedAt + TRASH_MS - Date.now()) / (24 * 60 * 60 * 1000)))
    return { ...row, daysLeft }
  })

  return {
    plan,
    demo,
    products: puede(plan, 'opciones') ? productRows : productRows.map((row) => ({ ...row, options: [] })),
    orders: orderRows,
    appointments: appointmentRows,
    customers: customerRows,
    invoices: invoiceRows,
    payments: paymentRows,
    purchases: purchaseRows,
    expenses: expenseRows,
    content: Object.fromEntries(contentRows.filter((item) => item.key !== 'vapidKeys' && item.key !== 'productsSeeded' && contentKeyAllowed(item.key)).map((item) => [item.key, item.value])),
    trash: {
      products: withDaysLeft(trashedProducts),
      orders: withDaysLeft(trashedOrders),
      appointments: withDaysLeft(trashedAppointments),
      customers: withDaysLeft(trashedCustomers),
      images: withDaysLeft(trashedImages),
      invoices: withDaysLeft(trashedInvoices),
    },
  }
})

// ───────────────────────────────────────────────────────────────────────
// ADMIN — productos y servicios
// ───────────────────────────────────────────────────────────────────────
/** Las opciones que quedan guardadas, ya revisadas. */
function optionsToSave(data: { kind: string; options?: Opcion[] }, current: typeof products.$inferSelect | undefined, price: number): Opcion[] {
  const before = current?.options ?? []
  const plan = currentPlan().plan
  // Sin «opciones» en el plan solo se edita el precio de la primera; las demás se conservan.
  if (!puede(plan, 'opciones') || (!Array.isArray(data.options) && data.kind === 'producto')) return before.map((option, index) => (index ? option : { ...option, price }))
  if (data.kind !== 'producto' || !data.options?.length) return []
  if (data.options.length < MIN_OPCIONES) throw new Error('Agrega al menos dos opciones, o quítalas todas.')
  if (data.options.length > MAX_OPCIONES) throw new Error(`Cada producto puede tener hasta ${MAX_OPCIONES} opciones.`)
  const heir = heirOf(data.options)
  const names = new Set<string>()
  return data.options.map((raw, index) => {
    const name = clean(raw.name, 60)
    if (!name) throw new Error(`Escribe el nombre de la opción ${index + 1}.`)
    if (names.has(name.toLowerCase())) throw new Error(`Hay dos opciones que se llaman «${name}».`)
    names.add(name.toLowerCase())
    const optionPrice = Math.round(Number(raw.price))
    if (!(optionPrice > 0)) throw new Error(`Ponle precio a «${name}».`)
    const saved = before.find((option) => option.id === Number(raw.id))
    const inherits = !before.length && Boolean(current) && index === heir
    // Con lotes, una opción nueva empieza en 0 y se suma con «Reponer».
    const stock = saved || inherits || !puede(plan, 'lotes') ? Math.max(0, Math.floor(Number(raw.stock) || 0)) : 0
    return { id: saved?.id ?? newOptionId(), name, price: optionPrice, stock, image: clean(raw.image, 1000), cost: saved?.cost ?? (inherits ? current!.cost : 0) }
  })
}
/** Al estrenar opciones, la que se queda con las unidades y las compras que ya
 * tenía el producto (el panel la manda con id 0). */
const heirOf = (options: Opcion[]) => Math.max(0, options.findIndex((option) => Number(option.id) === 0))
/** Un número que no se repite: un pedido viejo nunca apunta a otra opción. */
const newOptionId = () => (crypto.getRandomValues(new Uint32Array(1))[0] >>> 1) || 1
const photosOf = (product: typeof products.$inferSelect) => [...new Set([product.image, ...(product.images ?? []), ...(product.options ?? []).map((option) => option.image)].filter(Boolean))]

export const saveProduct = createServerFn({ method: 'POST' })
  .inputValidator((data: { id?: number; kind: string; name: string; category: string; description: string; price: number; originalPrice?: number; stock: number; durationMinutes: number; image: string; images?: string[]; options?: Opcion[]; featured: boolean; active: boolean; guaranteeDays?: number }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    if (!clean(data.name)) throw new Error('Escribe el nombre del artículo.')
    if (!['producto', 'servicio'].includes(data.kind)) throw new Error('Tipo de artículo inválido.')
    if (!(Number(data.price) >= 0) || !(Number(data.stock) >= 0)) throw new Error('El precio y las existencias no pueden ser negativos.')
    // Plan Completo: un producto nuevo empieza en 0 y las unidades se suman con
    // «Reponer» (así queda registrado lo que costaron, igual que en JB Tech Store).
    // Plan Profesional (sin lotes): las unidades se ponen directo al crearlo.
    // Plan Básico: no lleva existencias (nuevo = 0; al editar se conserva lo que había).
    // Fotos extra: hasta 10, sin repetir la principal ni entre ellas.
    const mainImage = clean(data.image, 1000)
    const images = [...new Set((Array.isArray(data.images) ? data.images : []).map((url) => clean(url, 1000)).filter((url) => url && url !== mainImage))].slice(0, 10)
    const values = { images, kind: data.kind, name: clean(data.name, 160), category: clean(data.category, 80) || 'General', description: clean(data.description, 2000), price: Math.round(Number(data.price)), originalPrice: Math.max(0, Math.round(Number(data.originalPrice) || 0)), stock: data.id || (puede(currentPlan().plan, 'existencia') && !puede(currentPlan().plan, 'lotes')) ? Math.floor(Number(data.stock) || 0) : 0, durationMinutes: Math.max(0, Math.floor(Number(data.durationMinutes) || 0)), image: clean(data.image, 1000), featured: data.featured, active: data.active }
    // Sin «retoque» en el plan, los días que ya tenga el artículo se conservan.
    const conRetoque = puede(currentPlan().plan, 'retoque')
    const [current] = data.id ? await db.select().from(products).where(eq(products.id, data.id)).limit(1) : []
    const options = optionsToSave(data, current, values.price)
    // Con opciones, el producto lleva el precio y el costo de la primera y la suma de las unidades.
    const summary = options.length ? { options, price: options[0].price, cost: options[0].cost ?? 0, stock: options.reduce((sum, option) => sum + option.stock, 0) } : { options }
    if (data.id) {
      const removed = (current?.options ?? []).filter((option) => !options.some((kept) => kept.id === option.id))
      // Las unidades que todavía no se han vendido no se pueden quedar sin opción.
      if (removed.length > (options.length ? 0 : 1)) {
        const lots = await db.select({ optionId: purchases.optionId, units: sql<number>`sum(${purchases.remainingQuantity})::int` }).from(purchases)
          .where(and(eq(purchases.productId, data.id), inArray(purchases.optionId, removed.map((option) => option.id)), gt(purchases.remainingQuantity, 0))).groupBy(purchases.optionId)
        const left = lots[options.length ? 0 : 1]
        if (left) throw new Error(`«${removed.find((option) => option.id === left.optionId)?.name}» todavía tiene ${left.units} sin vender. Para quitarla, borra antes esa compra en «Ver sus compras».`)
      }
      const guaranteeDays = conRetoque && data.guaranteeDays !== undefined ? cleanDays(data.guaranteeDays) : current?.guaranteeDays ?? 0
      // Las fotos que ya no se usan (ni como principal ni en la galería) van
      // a la papelera de imágenes.
      const kept = new Set([mainImage, ...images, ...options.map((option) => option.image)])
      for (const url of current ? photosOf(current) : []) {
        if (!kept.has(url)) await trashImage(url, 'Imagen reemplazada desde el panel de administración')
      }
      await db.update(products).set({ ...values, ...summary, guaranteeDays }).where(eq(products.id, data.id))
      // Al estrenar opciones, lo que ya había pasa a la primera. Al quitarlas
      // todas, las compras vuelven a ser del producto.
      if (options.length && !current?.options.length) await db.update(purchases).set({ optionId: options[heirOf(data.options ?? [])].id }).where(eq(purchases.productId, data.id))
      if (!options.length && current?.options.length) {
        await db.update(purchases).set({ optionId: 0 }).where(eq(purchases.productId, data.id))
        await syncCurrentCost(data.id)
      }
      return data.id
    }
    const [created] = await db.insert(products).values({ ...values, ...summary, guaranteeDays: conRetoque ? cleanDays(data.guaranteeDays) : 0 }).returning({ id: products.id })
    return created.id
  })

// "Eliminar" un producto/servicio ahora lo manda a la papelera (30 días
// para restaurarlo) en vez de borrarlo físicamente. La imagen se conserva
// mientras el producto pueda restaurarse; solo se manda a su propia
// papelera cuando el producto se elimina definitivamente (`purgeProduct`
// manual, o automáticamente vía `cleanupExpired`).
export const deleteProduct = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  await db.update(products).set({ deletedAt: new Date() }).where(eq(products.id, data))
  return true
})

export const restoreProduct = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.update(products).set({ deletedAt: null }).where(eq(products.id, data))
  return true
})

// Elimina definitivamente un producto/servicio antes de que se cumplan los
// 30 días automáticos (acción manual desde la papelera). Su imagen pasa a
// la papelera de imágenes, no se borra de GitHub al instante.
export const purgeProduct = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  const [product] = await db.select().from(products).where(eq(products.id, data)).limit(1)
  await db.delete(products).where(eq(products.id, data))
  for (const url of product ? photosOf(product) : []) await trashImage(url, 'Producto eliminado definitivamente desde la papelera')
  return true
})

// ───────────────────────────────────────────────────────────────────────
// ADMIN — pedidos y citas
// ───────────────────────────────────────────────────────────────────────
export const updateOrderStatus = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number; status: string; paymentStatus: string; force?: boolean }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('pedidos')
    checkStatus(data.status, data.paymentStatus, ORDER_STATUSES)
    const [current] = await db.select().from(orders).where(eq(orders.id, data.id)).limit(1)
    if (!current) throw new Error('Pedido no encontrado.')
    const cancelling = data.status === 'Cancelado' && current.status !== 'Cancelado'
    const reopening = data.status !== 'Cancelado' && current.status === 'Cancelado'
    if (cancelling) await checkInvoiceForCancel('pedido', data.id, Boolean(data.force))
    let items = current.items as OrderItem[]
    // Cancelar devuelve las unidades a sus lotes. Reactivar las vuelve a
    // sacar (si todavía hay), y el costo se recalcula: pueden salir ahora
    // de otros lotes que cuando se hizo el pedido.
    if (cancelling) await returnLines(items)
    if (reopening) {
      try { items = await takeLines(items) }
      catch (caught) { throw new Error(`${caught instanceof Error ? caught.message : 'No hay suficientes unidades.'} No se puede reactivar este pedido; si tienes más, regístralas con «Reponer».`) }
    }
    await db.update(orders).set({ status: data.status, paymentStatus: data.paymentStatus, items }).where(eq(orders.id, data.id))
    if (reopening) await reopenInvoiceFor('pedido', data.id)
    if (data.paymentStatus === 'Pagado' && current.paymentStatus !== 'Pagado') await settleInvoiceFor('pedido', data.id)
    return true
  })

// "Eliminar" un pedido lo manda a la papelera. Antes revisa su factura
// relacionada (ver `checkInvoiceForCancel`): si tiene abonos, exige
// `force: true` para continuar y NO la cancela; si no tiene abonos, la
// cancela automáticamente junto con el pedido.
export const deleteOrder = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number; force?: boolean }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('pedidos')
    const [current] = await db.select().from(orders).where(eq(orders.id, data.id)).limit(1)
    if (!current) throw new Error('Pedido no encontrado.')
    const invoice = await checkInvoiceForCancel('pedido', data.id, Boolean(data.force))
    await trashInvoiceWith(invoice)
    // Al mandarlo a la papelera, sus unidades vuelven al inventario
    // (si ya estaba cancelado, ya habían vuelto).
    await db.update(orders).set({ deletedAt: new Date() }).where(eq(orders.id, data.id))
    if (current.status !== 'Cancelado') await returnLines(current.items as OrderItem[])
    return true
  })

// Restaurar un pedido de la papelera: vuelve como "Cancelado" (sus
// unidades ya habían vuelto al inventario). Si se quiere retomar, se
// cambia el estado y ahí se vuelven a sacar las unidades.
export const restoreOrder = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.update(orders).set({ deletedAt: null, status: 'Cancelado' }).where(eq(orders.id, data))
  await restoreInvoiceOf('pedido', data)
  return true
})

export const purgeOrder = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await purgeInvoiceOf('pedido', data)
  await db.delete(orders).where(eq(orders.id, data))
  return true
})

export const updateAppointmentStatus = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number; status: string; paymentStatus: string; force?: boolean }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('citas')
    checkStatus(data.status, data.paymentStatus, APPOINTMENT_STATUSES)
    const [current] = await db.select().from(appointments).where(eq(appointments.id, data.id)).limit(1)
    if (!current) throw new Error('Cita no encontrada.')
    if (data.status === 'Cancelada' && current.status !== 'Cancelada') await checkInvoiceForCancel('cita', data.id, Boolean(data.force))
    await db.update(appointments).set({ status: data.status, paymentStatus: data.paymentStatus }).where(eq(appointments.id, data.id))
    if (data.status !== 'Cancelada' && current.status === 'Cancelada') await reopenInvoiceFor('cita', data.id)
    if (data.paymentStatus === 'Pagado' && current.paymentStatus !== 'Pagado') await settleInvoiceFor('cita', data.id)
    return true
  })

export const deleteAppointment = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number; force?: boolean }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('citas')
    const invoice = await checkInvoiceForCancel('cita', data.id, Boolean(data.force))
    await trashInvoiceWith(invoice)
    await db.update(appointments).set({ deletedAt: new Date() }).where(eq(appointments.id, data.id))
    return true
  })

// Igual que los pedidos: vuelve como "Cancelada" (su factura se anuló al
// borrarla). Para retomarla se cambia el estado y la factura se reactiva.
export const restoreAppointment = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.update(appointments).set({ deletedAt: null, status: 'Cancelada' }).where(eq(appointments.id, data))
  await restoreInvoiceOf('cita', data)
  return true
})

export const purgeAppointment = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await purgeInvoiceOf('cita', data)
  await db.delete(appointments).where(eq(appointments.id, data))
  return true
})

export const saveAppointmentAdmin = createServerFn({ method: 'POST' })
  .inputValidator((data: { name: string; phone: string; email: string; serviceId: number; date: string; time: string; notes: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('citas')
    data = { ...data, name: clean(data.name, 120), phone: clean(data.phone, 40), email: clean(data.email, 160), notes: clean(data.notes, 600) }
    if (!data.name || !data.date || !data.time) throw new Error('Completa el nombre, la fecha y la hora.')
    const [service] = await db.select().from(products).where(and(eq(products.id, data.serviceId), isNull(products.deletedAt))).limit(1)
    if (!service || service.kind !== 'servicio') throw new Error('Selecciona un servicio válido.')
    const customer = await findOrCreateCustomer(data)
    const appointmentNumber = makeFolio('CITA')
    const [appointment] = await db.insert(appointments).values({ appointmentNumber, customerId: customer.id, customerName: data.name, phone: data.phone, email: data.email, serviceId: service.id, serviceName: service.name, price: service.price, date: data.date, time: data.time, notes: data.notes }).returning()
    await db.insert(invoices).values({ folio: makeFolio('FAC'), sourceType: 'cita', sourceId: appointment.id, customerId: customer.id, customerName: data.name, phone: data.phone, concept: `${service.name} — cita del ${data.date} ${data.time}`, total: service.price })
    return appointment.id
  })

// ───────────────────────────────────────────────────────────────────────
// ADMIN — facturas y abonos (saldo pendiente)
// ───────────────────────────────────────────────────────────────────────
export const registerPayment = createServerFn({ method: 'POST' })
  .inputValidator((data: { invoiceId: number; amount: number; method: string; note: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('cobros')
    if (!data.amount || data.amount <= 0) throw new Error('El monto del abono debe ser mayor a cero.')
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, data.invoiceId)).limit(1)
    if (!invoice) throw new Error('Factura no encontrada.')
    if (invoice.status === 'Cancelada') throw new Error('Esta factura está anulada: no se le pueden registrar abonos.')
    if (invoice.deletedAt) throw new Error('Esta factura está en la papelera. Restáurala primero.')
    const amount = Math.round(Number(data.amount))
    const due = invoice.total - invoice.paid
    if (amount > due) throw new Error(`El abono no puede ser mayor que el saldo pendiente (${formatMoney(due)}).`)
    const folio = makeFolio('REC')
    const newPaid = invoice.paid + amount
    const status = newPaid >= invoice.total ? 'Pagada' : newPaid > 0 ? 'Abonado' : 'Pendiente'
    await db.insert(payments).values({ folio, invoiceId: invoice.id, amount, method: clean(data.method, 30) || 'Efectivo', note: clean(data.note, 200) })
    await db.update(invoices).set({ paid: newPaid, status }).where(eq(invoices.id, invoice.id))
    if (status === 'Pagada') await syncSourcePayment(invoice.sourceType, invoice.sourceId, status)
    return { folio }
  })

// "Anular factura" (antes "eliminar"): la factura nunca se borra
// físicamente, solo cambia a estado 'Cancelada' y deja de contar para
// saldos pendientes. Si ya tiene abonos registrados, exige `force: true`
// para evitar anulaciones accidentales de facturas con dinero de por medio.
export const cancelInvoice = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number; force?: boolean }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('cobros')
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, data.id)).limit(1)
    if (!invoice) throw new Error('Factura no encontrada.')
    if (invoice.paid > 0 && !data.force) throw new Error('Esta factura ya tiene abonos registrados. Confirma de nuevo para anularla de todas formas.')
    await db.update(invoices).set({ status: 'Cancelada' }).where(eq(invoices.id, data.id))
    return true
  })

// Enviar una factura a la papelera: deja de verse en Cobros y no cuenta en
// los saldos. Si todavía está vigente, se anula al mismo tiempo. Con
// abonos exige confirmación (`force`). 30 días para restaurarla.
export const deleteInvoice = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number; force?: boolean }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('cobros')
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, data.id)).limit(1)
    if (!invoice) throw new Error('Factura no encontrada.')
    if (invoice.paid > 0 && !data.force) throw new Error('Esta factura tiene abonos registrados. Confirma de nuevo para enviarla a la papelera.')
    await db.update(invoices).set({ deletedAt: new Date(), status: 'Cancelada' }).where(eq(invoices.id, data.id))
    return true
  })

export const restoreInvoice = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.update(invoices).set({ deletedAt: null }).where(eq(invoices.id, data))
  return true
})

// Borra definitivamente la factura y todos sus abonos/recibos.
export const purgeInvoice = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.delete(payments).where(eq(payments.invoiceId, data))
  await db.delete(invoices).where(eq(invoices.id, data))
  return true
})

// ───────────────────────────────────────────────────────────────────────
// ADMIN — contenido del sitio
// ───────────────────────────────────────────────────────────────────────
export const saveContent = createServerFn({ method: 'POST' }).inputValidator((data: Record<string, string>) => data).handler(async ({ data }) => {
  await requireAdmin()
  for (const [key, raw] of Object.entries(data)) {
    if (key === 'vapidKeys' || key === 'productsSeeded') continue
    if (!contentKeyAllowed(key)) continue // texto de una función que el plan no incluye: no se toca
    // Los correos de avisos se guardan limpios: "a@x.com, b@y.com".
    const value = key === 'notificationEmail' ? parseEmailList(String(raw ?? '')).join(', ') : String(raw ?? '')
    await db.insert(content).values({ key, value }).onConflictDoUpdate({ target: content.key, set: { value } })
  }
  return true
})

// ───────────────────────────────────────────────────────────────────────
// ADMIN — clientes
// ───────────────────────────────────────────────────────────────────────
export const saveCustomer = createServerFn({ method: 'POST' })
  .inputValidator((data: { id?: number; name: string; email: string; phone: string; address: string; notes: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('clientes')
    const name = data.name.trim()
    if (!name) throw new Error('El nombre es obligatorio.')
    const values = { name, email: data.email.trim(), phone: data.phone.trim(), address: data.address.trim(), notes: data.notes.trim() }
    if (data.id) {
      await db.update(customers).set(values).where(eq(customers.id, data.id))
      return data.id
    }
    const [created] = await db.insert(customers).values(values).returning({ id: customers.id })
    return created.id
  })

export const deleteCustomer = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('clientes')
  await db.update(customers).set({ deletedAt: new Date() }).where(eq(customers.id, data))
  return true
})

export const restoreCustomer = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.update(customers).set({ deletedAt: null }).where(eq(customers.id, data))
  return true
})

export const purgeCustomer = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('papelera')
  await db.delete(customers).where(eq(customers.id, data))
  return true
})

// ───────────────────────────────────────────────────────────────────────
// NOTIFICACIONES AL TELÉFONO (app «<marca> Admin») — ver src/lib/push.ts.
// Igual que en JB Tech Store: Web Push hecho a mano con WebCrypto.
// ───────────────────────────────────────────────────────────────────────
const PUSH_SUBJECT = BRAND.site


function prettyDateEs(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Intl.DateTimeFormat('es-DO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

function prettyTimeEs(time: string) {
  const [h, min] = time.split(':').map(Number)
  if (Number.isNaN(h)) return time
  return `${((h + 11) % 12) + 1}:${String(min || 0).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`
}

/** Claves VAPID: se crean solas la primera vez y se guardan en la tabla de
 * contenido (key `vapidKeys`). Nunca se mandan al navegador. */
async function getVapidKeys(): Promise<VapidKeys> {
  const read = async () => {
    const [row] = await db.select().from(content).where(eq(content.key, 'vapidKeys')).limit(1)
    if (!row?.value) return null
    try { return JSON.parse(row.value) as VapidKeys } catch { return null }
  }
  const existing = await read()
  if (existing?.publicKey && existing.privateJwk) return existing
  const fresh = await generateVapidKeys()
  await db.insert(content).values({ key: 'vapidKeys', value: JSON.stringify(fresh) }).onConflictDoNothing()
  return (await read()) ?? fresh
}

async function sendToSubscriptions(rows: Array<{ id: number; endpoint: string; p256dh: string; auth: string }>, message: PushMessage) {
  if (!rows.length) return { sent: 0, failed: 0, problem: '' }
  const keys = await getVapidKeys()
  const results = await Promise.all(rows.map((row) => sendPush(row, message, keys, PUSH_SUBJECT)))
  // Si el servicio de avisos falló un momento (sin conexión, "muy ocupado"
  // o error de su lado), se intenta una vez más antes de rendirse.
  const retry = rows.map((_, index) => index).filter((index) => results[index].result === 'error' && (results[index].status === 0 || results[index].status === 429 || results[index].status >= 500))
  if (retry.length) {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await Promise.all(retry.map(async (index) => { results[index] = await sendPush(rows[index], message, keys, PUSH_SUBJECT) }))
  }
  // Aparatos que ya no existen (app desinstalada o permiso quitado): fuera.
  const gone = rows.filter((_, index) => results[index].result === 'gone').map((row) => row.id)
  if (gone.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, gone))
  const firstProblem = results.find((item) => item.result !== 'ok')
  return {
    sent: results.filter((item) => item.result === 'ok').length,
    failed: results.filter((item) => item.result !== 'ok').length,
    problem: firstProblem ? `${firstProblem.result === 'gone' ? 'el aparato ya no acepta avisos' : 'error'} (código ${firstProblem.status || 'sin respuesta'}${firstProblem.detail ? `: ${firstProblem.detail}` : ''})` : '',
  }
}

async function notifyAdmins(message: PushMessage) {
  if (!puede(currentPlan().plan, 'app')) return { sent: 0, failed: 0, problem: '' } // la app con avisos es del plan Completo
  await ensureSchema()
  const rows = await db.select().from(pushSubscriptions)
  return sendToSubscriptions(rows, message)
}

/** Lo que la app necesita para activar las notificaciones en un aparato. */
export const getPushSetup = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin()
  requirePlan('app')
  await ensureSchema()
  const keys = await getVapidKeys()
  const rows = await db.select({ id: pushSubscriptions.id, endpoint: pushSubscriptions.endpoint, label: pushSubscriptions.label, createdAt: pushSubscriptions.createdAt }).from(pushSubscriptions).orderBy(desc(pushSubscriptions.createdAt))
  return { publicKey: keys.publicKey, devices: rows.map((row) => ({ id: row.id, endpoint: row.endpoint, label: row.label, createdAt: row.createdAt })) }
})

export const savePushSubscription = createServerFn({ method: 'POST' })
  .inputValidator((data: { endpoint: string; p256dh: string; auth: string; label: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('app')
    await ensureSchema()
    const endpoint = String(data.endpoint || '')
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) throw new Error('La suscripción del navegador no es válida.')
    if (!data.p256dh || !data.auth) throw new Error('Faltan las claves de la suscripción.')
    const values = { endpoint, p256dh: String(data.p256dh).slice(0, 200), auth: String(data.auth).slice(0, 100), label: String(data.label || '').slice(0, 80) }
    await db.insert(pushSubscriptions).values(values).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { p256dh: values.p256dh, auth: values.auth, label: values.label } })
    return true
  })

export const removePushSubscription = createServerFn({ method: 'POST' }).inputValidator((endpoint: string) => endpoint).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('app')
  await ensureSchema()
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, String(data || '')))
  return true
})

/** Manda un aviso de prueba (a este aparato o, sin endpoint, a todos). */
export const sendTestPush = createServerFn({ method: 'POST' }).inputValidator((endpoint: string) => endpoint).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('app')
  await ensureSchema()
  const rows = data
    ? await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, String(data)))
    : await db.select().from(pushSubscriptions)
  if (!rows.length) throw new Error('Este aparato todavía no tiene las notificaciones activadas.')
  const result = await sendToSubscriptions(rows, { title: '🔔 Notificaciones activadas', body: 'Así te va a llegar cada cita y cada pedido nuevo de la tienda.', url: '/admin', tag: 'prueba' })
  if (!result.sent) throw new Error(`No se pudo entregar la prueba: ${result.problem}. Toca «Activar notificaciones» otra vez.`)
  return result
})

// ───────────────────────────────────────────────────────────────────────
// ADMIN — compras (Reponer), ventas por fuera y gastos (igual que en JB)
// ───────────────────────────────────────────────────────────────────────

// Registra una compra: suma las unidades y crea un lote con su costo. Las
// ventas sacan primero del lote más viejo. `fund` = con qué dinero se pagó.
export const recordPurchase = createServerFn({ method: 'POST' })
  .inputValidator((data: { productId: number; optionId?: number; quantity: number; unitCost: number; fund?: string; notes?: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('lotes')
    const fund: Fund = FUNDS.includes(data.fund as Fund) ? (data.fund as Fund) : 'capital'
    const product = await loadProduct(Number(data.productId))
    if (!product || product.kind !== 'producto') throw new Error('Elige un producto (los servicios no llevan existencias).')
    const option = opcionDe(product.options, Number(data.optionId) || 0)
    if (option === undefined || (option && !data.optionId)) throw new Error(`Escoge cuál opción de ${product.name} compraste.`)
    const quantity = Math.round(Number(data.quantity))
    const unitCost = Math.round(Number(data.unitCost))
    if (!Number.isFinite(quantity) || quantity < 1) throw new Error('Pon cuántas unidades compraste (al menos 1).')
    if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error('El costo no es válido.')
    // El lote nuevo solo pasa a ser "el costo actual" si ya no quedaba
    // existencia vieja (es el próximo que se va a vender).
    if ((option ? option.stock : product.stock) <= 0) await setCost(product.id, option?.id ?? 0, unitCost)
    await changeStock(product.id, option?.id ?? 0, quantity)
    await db.insert(purchases).values({ productId: product.id, optionId: option?.id ?? 0, productName: nombreConOpcion(product.name, option?.name), fund, quantity, unitCost, totalCost: quantity * unitCost, remainingQuantity: quantity, notes: clean(data.notes, 300) })
    return { total: quantity * unitCost, fund }
  })

// Borra una compra registrada por error. Solo quita lo que TODAVÍA no se ha
// vendido de ese lote; lo vendido se queda (esas ventas guardaron su costo).
export const deletePurchase = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('lotes')
  const [purchase] = await db.select().from(purchases).where(eq(purchases.id, data)).limit(1)
  if (!purchase) throw new Error('Esa compra ya no existe.')
  if (purchase.remainingQuantity <= 0) throw new Error('Ese lote ya se vendió completo: no queda nada que quitar.')
  const sold = purchase.quantity - purchase.remainingQuantity
  if (sold > 0) {
    await db.update(purchases).set({ quantity: sold, remainingQuantity: 0, totalCost: sold * purchase.unitCost, notes: `${purchase.notes ? `${purchase.notes} · ` : ''}ajustada: se quitaron ${purchase.remainingQuantity} sin vender` }).where(eq(purchases.id, data))
  } else {
    await db.delete(purchases).where(eq(purchases.id, data))
  }
  await changeStock(purchase.productId, purchase.optionId, -purchase.remainingQuantity)
  await syncCurrentCost(purchase.productId, purchase.optionId)
  return true
})

// Venta hecha por fuera de la web (en persona o por WhatsApp): sale del
// inventario por lotes, crea el pedido (ya entregado) con su factura y, si
// ya pagaron, el abono. Cuenta en Finanzas igual que un pedido de la tienda.
export const recordManualSale = createServerFn({ method: 'POST' })
  .inputValidator((data: { customerName?: string; phone?: string; notes?: string; paid: boolean; items: Array<{ productId: number; optionId?: number; quantity: number; price: number }> }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('ventaFuera')
    if (!Array.isArray(data.items) || !data.items.length) throw new Error('Agrega al menos un producto.')
    const lines: OrderItem[] = []
    for (const raw of data.items) {
      const productId = Number(raw.productId)
      const quantity = Math.round(Number(raw.quantity))
      const price = Math.round(Number(raw.price))
      if (!Number.isInteger(productId) || productId < 1) throw new Error('Elige el producto de cada línea.')
      if (!Number.isFinite(quantity) || quantity < 1) throw new Error('La cantidad debe ser 1 o más.')
      if (!Number.isFinite(price) || price < 0) throw new Error('El precio no es válido.')
      const row = await loadProduct(productId)
      if (!row || row.kind !== 'producto') throw new Error('Uno de los productos ya no existe.')
      const option = opcionDe(row.options, Number(raw.optionId) || 0)
      if (option === undefined || (option && !raw.optionId)) throw new Error(`Escoge cuál opción de ${row.name} vendiste.`)
      const product = option ? { ...row, name: nombreConOpcion(row.name, option.name), stock: option.stock } : row
      const already = lines.filter((line) => line.id === productId && (line.optionId ?? 0) === (option?.id ?? 0)).reduce((sum, line) => sum + line.quantity, 0)
      if (product.stock < already + quantity) throw new Error(`No hay suficientes unidades de ${product.name} (quedan ${product.stock}). Si tienes más, regístralas primero con «Reponer».`)
      lines.push({ id: product.id, ...(option ? { optionId: option.id } : {}), name: product.name, price, quantity, ...withDays(puede(currentPlan().plan, 'retoque') ? product.guaranteeDays : 0) })
    }
    const items = await takeLines(lines)
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const customerName = clean(data.customerName, 120) || 'Venta en persona'
    const phone = clean(data.phone, 40)
    const customer = phone ? await findOrCreateCustomer({ name: customerName, phone }) : null
    const orderNumber = makeFolio('VTA')
    const paid = Boolean(data.paid)
    const [order] = await db.insert(orders).values({ orderNumber, customerId: customer?.id ?? null, customerName, email: '', phone, address: '', items, total, status: 'Entregado', paymentStatus: paid ? 'Pagado' : 'Pendiente' }).returning()
    const units = items.reduce((sum, item) => sum + item.quantity, 0)
    const [invoice] = await db.insert(invoices).values({ folio: makeFolio('FAC'), sourceType: 'pedido', sourceId: order.id, customerId: customer?.id ?? null, customerName, phone, concept: `Venta por fuera ${orderNumber} — ${units} artículo(s)${clean(data.notes, 120) ? ` · ${clean(data.notes, 120)}` : ''}`, total, paid: paid ? total : 0, status: paid ? 'Pagada' : 'Pendiente' }).returning()
    if (paid && total > 0) await db.insert(payments).values({ folio: makeFolio('REC'), invoiceId: invoice.id, amount: total, method: 'Efectivo', note: 'Venta por fuera' })
    return { orderNumber, total }
  })

// Gasto del negocio (sale del dinero del negocio) o personal (de lo tuyo).
export const recordExpense = createServerFn({ method: 'POST' })
  .inputValidator((data: { type: string; description: string; amount: number }) => data)
  .handler(async ({ data }) => {
    await requireAdmin()
    requirePlan('gastos')
    const description = clean(data.description, 200)
    const amount = Math.round(Number(data.amount))
    if (!description) throw new Error('Escribe qué fue el gasto.')
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('El monto debe ser mayor a 0.')
    await db.insert(expenses).values({ type: data.type === 'personal' ? 'personal' : 'negocio', description, amount })
    return true
  })

export const deleteExpense = createServerFn({ method: 'POST' }).inputValidator((id: number) => id).handler(async ({ data }) => {
  await requireAdmin()
  requirePlan('gastos')
  await db.delete(expenses).where(eq(expenses.id, data))
  return true
})
