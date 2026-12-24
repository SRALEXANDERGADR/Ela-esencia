// Tipos, fechas, textos y cuentas que comparten las pantallas del panel.
// Las reglas son las de siempre; aquí solo están en un mismo lugar.
import { createContext, useContext, useEffect, useRef } from 'react'
import { BRAND } from '@/lib/brand'
import type { InvoiceLike, PaymentLike } from '@/lib/invoice'
import { formatMoney } from '@/lib/money'
import { claveDe, conOpcion, menosQueda, type Escogido, type Opcion } from '@/lib/opciones'
import type { Funcion, Plan } from '@/lib/plan'
import type { Aviso, Pregunta } from '../ui'

// ─── Tipos (los datos llegan así de getAdminData) ───
/** Con `optionId` es una opción de un producto (ver `vendibles`). */
export type Product = Escogido & { options?: Opcion[]; id: number; kind: string; name: string; category: string; description: string; price: number; originalPrice: number; cost: number; stock: number; durationMinutes: number; image: string; images: string[]; featured: boolean; active: boolean; guaranteeDays: number }
export type Purchase = { id: number; productId: number; optionId: number; productName: string; fund: string; quantity: number; unitCost: number; totalCost: number; remainingQuantity: number; notes: string; createdAt: string | Date }
export type Expense = { id: number; type: string; description: string; amount: number; createdAt: string | Date }
export type Order = { id: number; orderNumber: string; customerId: number | null; customerName: string; email: string; phone: string; address: string; total: number; status: string; paymentStatus: string; items: Array<{ id: number; optionId?: number; name: string; price: number; quantity: number; cost?: number; reinvCost?: number; reinvQty?: number; guaranteeDays?: number }>; createdAt: string | Date }
export type Appointment = { id: number; appointmentNumber: string; customerId: number | null; customerName: string; phone: string; email: string; serviceId: number | null; serviceName: string; price: number; date: string; time: string; notes: string; status: string; paymentStatus: string; guaranteeDays: number; createdAt: string | Date }
export type Customer = { id: number; name: string; email: string; phone: string; address: string; notes: string; createdAt: string | Date }
export type Invoice = InvoiceLike & { sourceId: number; customerId: number | null }
export type Doc = InvoiceLike
export type Payment = PaymentLike & { id: number; invoiceId: number }
export type TrashImage = { id: number; path: string; url: string; reason: string; deletedAt: string | Date; daysLeft: number }
type ConPlazo<T> = T & { daysLeft: number }
export type TrashData = { products: ConPlazo<Product>[]; orders: ConPlazo<Order>[]; appointments: ConPlazo<Appointment>[]; customers: ConPlazo<Customer>[]; images: TrashImage[]; invoices: ConPlazo<Invoice>[] }
export type AdminData = { plan: Plan; demo: boolean; products: Product[]; orders: Order[]; appointments: Appointment[]; customers: Customer[]; invoices: Invoice[]; payments: Payment[]; purchases: Purchase[]; expenses: Expense[]; content: Record<string, string>; trash: TrashData }

export type Tab = 'resumen' | 'citas' | 'pedidos' | 'facturas' | 'catalogo' | 'finanzas' | 'clientes' | 'contenido' | 'app' | 'papelera'
export const TAB_IDS: Tab[] = ['resumen', 'citas', 'pedidos', 'facturas', 'catalogo', 'finanzas', 'clientes', 'contenido', 'app', 'papelera']

export type CustomerDraft = { id?: number; name: string; email: string; phone: string; address: string; notes: string }
export type ProductDraft = { id?: number; options: Opcion[]; kind: string; name: string; category: string; description: string; price: number; originalPrice: number; stock: number; durationMinutes: number; image: string; images: string[]; featured: boolean; active: boolean; guaranteeDays: number }
export type Fund = 'capital' | 'reinversion'
// `clave` = qué producto u opción es (`claveDe`).
export type PurchaseDraft = { clave: string; quantity: string; unitCost: string; fund: Fund; notes: string }
export type SaleLine = { clave: string; quantity: string; price: string }
export type SaleDraft = { customerName: string; phone: string; notes: string; paid: boolean; lines: SaleLine[] }
export type ExpenseDraft = { type: 'negocio' | 'personal'; description: string; amount: string }
export type AppointmentDraft = { name: string; phone: string; email: string; serviceId: number; date: string; time: string; notes: string }
export type TrashKind = 'product' | 'customer' | 'order' | 'appointment' | 'invoice'

// ─── Constantes ───
export const FUND_LABEL: Record<Fund, string> = { capital: 'Dinero del negocio', reinversion: 'Dinero para reinvertir' }
export const LOW_STOCK = 3
export const ORDER_STATUSES = ['Pendiente', 'Preparando', 'Enviado', 'Entregado', 'Cancelado']
export const APPOINTMENT_STATUSES = ['Pendiente', 'Confirmada', 'Completada', 'Cancelada']
export const PAYMENT_STATUSES = ['Pendiente', 'Pagado', 'Reembolsado']
/** Botones rápidos de días: retoque gratis (servicios) o cambio (productos). */
export const PERK_PRESETS: Record<string, number[]> = { servicio: [0, 7, 15, 21, 30], producto: [0, 3, 7, 15, 30] }
export const blankCustomer: CustomerDraft = { name: '', email: '', phone: '', address: '', notes: '' }
export const blankProduct = (kind = 'servicio'): ProductDraft => ({ kind, options: [], name: '', category: '', description: '', price: 0, originalPrice: 0, images: [], stock: 0, durationMinutes: 30, image: '', featured: false, active: true, guaranteeDays: 0 })

// ─── Colores de los estados (siempre con su palabra al lado) ───
export type Tono = 'bien' | 'espera' | 'curso' | 'peligro' | 'quieto'
const TONOS: Record<string, Tono> = {
  Pendiente: 'espera', Preparando: 'curso', Enviado: 'curso', Entregado: 'bien', Cancelado: 'quieto',
  Confirmada: 'curso', Completada: 'bien', Cancelada: 'quieto',
  Pagado: 'bien', Reembolsado: 'quieto', Abonado: 'curso', Pagada: 'bien',
}
export const tonoDe = (estado: string): Tono => TONOS[estado] ?? 'quieto'
/** Una factura «Cancelada» se lee «Anulada», que es como se llama el botón. */
/** Cómo se lee el estado del pago. Lo que se guarda sigue siendo «Pendiente». */
export const nombrePago = (estado: string) => (estado === 'Pendiente' ? 'Sin pagar' : estado)
export const nombreFactura = (estado: string) => (estado === 'Cancelada' ? 'Anulada' : estado)

// ─── Dinero, fechas y textos ───
/** En el panel los precios van sin «.00»: se leen más rápido. Las facturas en PDF los llevan completos. */
export const dinero = (centavos: number) => formatMoney(centavos).replace(/\.00$/, '')
export const toCents = (value: string | number) => Math.round(Number(value || 0) * 100)
export const saldoDe = (invoice: { total: number; paid: number }) => Math.max(invoice.total - invoice.paid, 0)
/** Día y mes; el año solo se dice cuando no es este. */
export const shortDate = (value: string | Date) => { const d = new Date(value); return new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' as const }) }).format(d) }
/** «hace 5 min», «hace 3 h», «ayer» o la fecha. */
export const haceCuanto = (value: string | Date) => {
  const minutos = Math.round((Date.now() - new Date(value).getTime()) / 60000)
  if (minutos < 1) return 'ahora'
  if (minutos < 60) return `hace ${minutos} min`
  if (localIso(new Date(value)) === todayIso()) return `hace ${Math.round(minutos / 60)} h`
  const ayer = new Date(); ayer.setDate(ayer.getDate() - 1)
  if (localIso(new Date(value)) === localIso(ayer)) return 'ayer'
  return shortDate(value)
}
// Fecha local (no UTC): con toISOString, después de las 8 p. m. en RD ya
// salía la fecha de mañana.
export const localIso = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export const todayIso = () => localIso()
export const deIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : null }
export const masDiasIso = (iso: string, dias: number) => { const d = deIso(iso)!; d.setDate(d.getDate() + dias); return localIso(d) }
export const niceDate = (iso: string) => {
  const fecha = deIso(iso)
  if (!fecha) return iso
  if (iso === todayIso()) return 'Hoy'
  if (iso === masDiasIso(todayIso(), 1)) return 'Mañana'
  return new Intl.DateTimeFormat('es-DO', { weekday: 'short', day: 'numeric', month: 'short' }).format(fecha)
}
/** Título de un día de la agenda: «viernes, 18 de diciembre». */
export const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)
export const diaLargo = (iso: string) => { const f = deIso(iso); return f ? new Intl.DateTimeFormat('es-DO', { weekday: 'long', day: 'numeric', month: 'long' }).format(f) : iso }
/** El concepto de la factura, como se lee en el panel. En la base se guarda
 * «Pestañas — cita del 2026-12-20 10:30» o «Pedido X — 2 artículo(s)». */
export const conceptoClaro = (concepto: string) => concepto
  .replace(/ — cita del (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, (_, dia: string, hora: string) => `, cita ${dia === todayIso() ? 'de hoy' : dia === masDiasIso(todayIso(), 1) ? 'de mañana' : `del ${niceDate(dia)}`}, ${niceTime(hora)}`)
  .replace(/ — (\d+) artículo\(s\)/, (_, n: string) => `, ${n} ${n === '1' ? 'artículo' : 'artículos'}`)
export const parteDia = (iso: string) => { const f = deIso(iso); const p = (o: Intl.DateTimeFormatOptions) => (f ? new Intl.DateTimeFormat('es-DO', o).format(f).replace('.', '') : ''); return { semana: p({ weekday: 'short' }), dia: p({ day: 'numeric' }), mes: p({ month: 'short' }) } }
export const niceTime = (time: string) => {
  const [h, min] = time.split(':').map(Number)
  if (Number.isNaN(h)) return time
  return `${((h + 11) % 12) + 1}:${String(min || 0).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`
}
export const duracion = (minutos: number) => { const h = Math.floor(minutos / 60); const m = minutos % 60; return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min` }
export const daysText = (days: number) => `${days} ${days === 1 ? 'día' : 'días'}`
export const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
/** Fecha de la cita + días de retoque → «8 de noviembre». */
export const perkUntil = (iso: string, days: number) => { const [y, m, d] = iso.split('-').map(Number); return y ? new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d + days)) : '' }
export const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches' }
export const primerNombre = (nombre: string) => nombre.trim().split(' ')[0]
export const telefono = (valor: string) => { const d = (valor || '').replace(/\D/g, ''); const n = d.length === 11 && d.startsWith('1') ? d.slice(1) : d; return n.length === 10 ? `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}` : valor }
/** Para buscar sin tildes ni mayúsculas. */
export const sinTildes = (texto: string) => (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const coincide = (busca: string, ...valores: string[]) => { const palabras = sinTildes(busca).split(/\s+/).filter(Boolean); if (!palabras.length) return true; const todo = sinTildes(valores.join(' ')); const cifras = todo.replace(/\D/g, ''); return palabras.every((p) => todo.includes(p) || (/^[\d-]{4,}$/.test(p) && cifras.includes(p.replace(/\D/g, '')))) }

/** Enlace de WhatsApp para escribirle a una clienta. Los números de RD
 * de 10 dígitos (809/829/849) se completan con el 1 del país. */
export const waLink = (phone: string, text = '') => {
  let digits = (phone || '').replace(/\D/g, '')
  if (digits.length === 10) digits = `1${digits}`
  if (digits.length < 8) return ''
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

// ─── Mensajes del servidor ───
// Mensaje que el servidor lanza cuando un pedido/cita tiene una factura
// relacionada con abonos ya registrados (ver `checkInvoiceForCancel` en
// src/lib/store.ts). Se usa para distinguir ese caso y pedir una
// confirmación especial en vez de mostrar el error tal cual.
export const invoiceWarning = (message: string) => message.includes('factura relacionada')
export const sessionExpired = (message: string) => message.includes('Debes iniciar sesión')
export const errorText = (error: unknown, fallback = 'No pudimos completar la acción.') => error instanceof Error ? error.message : fallback

// ─── Datos del negocio (WhatsApp y ubicación de «Textos de la web») ───
let businessInfo: { name?: string; tagline?: string; whatsapp?: string; location?: string } = {}
export const ponerNegocio = (info: typeof businessInfo) => { businessInfo = info }
/** Nombre de la tienda para los mensajes de WhatsApp y el menú del panel. */
export const shopName = () => businessInfo.name?.trim() || BRAND.name
export const NOMBRE_APP = `${BRAND.name.split(' ')[0]} Admin`

// El módulo de facturas (jsPDF + html2canvas) pesa mucho: se carga solo
// cuando de verdad se descarga o comparte una factura.
const invoiceLib = () => import('@/lib/invoice')
/** Genera, descarga o comparte una factura o recibo. Devuelve false si falla. */
export async function withInvoiceLib(task: (lib: Awaited<ReturnType<typeof invoiceLib>>) => Promise<void>) {
  try {
    const lib = await invoiceLib()
    lib.setInvoiceBusiness(businessInfo)
    await task(lib)
    return true
  } catch { return false }
}
export const mensajePedido = (order: Order) => `Hola ${primerNombre(order.customerName)}, te escribimos de ${shopName()} sobre tu pedido ${order.orderNumber}.`
export const mensajeCita = (item: Appointment) => `Hola ${primerNombre(item.customerName)}, te escribimos de ${shopName()} para confirmar tu cita de ${item.serviceName} el ${niceDate(item.date).toLowerCase()} a las ${niceTime(item.time)}.`

// ─── Lotes ───
export type LotStatus = 'ahora' | 'espera' | 'vendido'
/** El lote que «se vende ahora» es el más viejo de ese producto (o de esa opción) que todavía tiene unidades. */
export function lotStatus(lot: Purchase, all: Purchase[]): LotStatus {
  if (lot.remainingQuantity <= 0) return 'vendido'
  const next = all.filter((other) => other.productId === lot.productId && other.optionId === lot.optionId && other.remainingQuantity > 0)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id)[0]
  return next?.id === lot.id ? 'ahora' : 'espera'
}

// ─── Cuentas ───────────────────────────────────────────────────────────
// Finanzas (mismas cuentas que JB Tech Store). Solo cuentan pedidos y citas
// "Pagado" que no estén cancelados. `cost` de cada línea es lo que costó esa
// unidad (sale de su lote de compra). Las citas (servicios) no tienen costo de
// mercancía: todo es ganancia.
export function cuentas(data: AdminData) {
  const paidOrders = data.orders.filter((order) => order.paymentStatus === 'Pagado' && order.status !== 'Cancelado')
  const paidAppointments = data.appointments.filter((item) => item.paymentStatus === 'Pagado' && item.status !== 'Cancelada')
  const ventasProductos = paidOrders.reduce((sum, order) => sum + order.total, 0)
  const ventasServicios = paidAppointments.reduce((sum, item) => sum + item.price, 0)
  const ingresos = ventasProductos + ventasServicios
  const costoVentas = paidOrders.reduce((sum, order) => sum + order.items.reduce((acc, item) => acc + (item.cost ?? 0) * item.quantity, 0), 0)
  const gananciaBruta = ingresos - costoVentas
  // El «Dinero para reinvertir» es de la dueña, como su cartera: si compra
  // mercancía con él, al venderla lo que costó vuelve a esa caja y lo que
  // ganó es 100% suyo (va directo a «Puedes retirar», no se reparte).
  let ventasReinv = 0
  let recuperadoReinv = 0
  for (const order of paidOrders) for (const item of order.items) {
    const reinvQty = Math.min(item.quantity, Math.max(0, item.reinvQty ?? 0))
    if (!reinvQty) continue
    ventasReinv += item.price * reinvQty
    recuperadoReinv += item.reinvCost ?? 0
  }
  const gananciaPropia = ventasReinv - recuperadoReinv
  const gananciaNegocio = gananciaBruta - gananciaPropia
  const gastadoReinv = data.purchases.filter((purchase) => purchase.fund === 'reinversion').reduce((sum, purchase) => sum + purchase.totalCost, 0)
  const gastadoCapital = data.purchases.filter((purchase) => purchase.fund !== 'reinversion').reduce((sum, purchase) => sum + purchase.totalCost, 0)
  const recuperadoCapital = costoVentas - recuperadoReinv
  const capitalInicial = Number(data.content.capitalInicial || 0)
  const gastosNegocio = data.expenses.filter((expense) => expense.type === 'negocio').reduce((sum, expense) => sum + expense.amount, 0)
  const gastosPersonales = data.expenses.filter((expense) => expense.type === 'personal').reduce((sum, expense) => sum + expense.amount, 0)
  const capitalDisponible = capitalInicial - gastadoCapital + recuperadoCapital - gastosNegocio
  const reinvestPercent = Number(data.content.reinvestPercent ?? 70)
  const reinversion = Math.round((gananciaNegocio * reinvestPercent) / 100)
  const paraTi = gananciaNegocio - reinversion
  const dineroReinvertir = reinversion - gastadoReinv + recuperadoReinv
  const disponibleRetirar = paraTi + gananciaPropia - gastosPersonales
  const inventoryValue = data.purchases.reduce((sum, purchase) => sum + purchase.remainingQuantity * purchase.unitCost, 0)
  const unpaidOrders = data.orders.filter((order) => order.paymentStatus !== 'Pagado' && order.status !== 'Cancelado')
  const unpaidAppointments = data.appointments.filter((item) => item.paymentStatus !== 'Pagado' && item.status !== 'Cancelada' && item.status !== 'Pendiente')
  const porCobrar = unpaidOrders.reduce((sum, order) => sum + order.total, 0) + unpaidAppointments.reduce((sum, item) => sum + item.price, 0)
  return { paidOrders, paidAppointments, ventasProductos, ventasServicios, ingresos, costoVentas, gananciaBruta, recuperadoReinv, gananciaPropia, gananciaNegocio, gastadoReinv, gastadoCapital, recuperadoCapital, capitalInicial, gastosNegocio, gastosPersonales, capitalDisponible, reinvestPercent, reinversion, paraTi, dineroReinvertir, disponibleRetirar, inventoryValue, porCobrar }
}
export type Cuentas = ReturnType<typeof cuentas>

/** Lo que de verdad se compra y se vende: cada producto, o cada una de sus opciones. */
export const claveProducto = (product: Product) => claveDe(product.id, product.optionId)
const vendiblesDe = (goods: Product[]): Product[] => goods.flatMap((product) => (product.options?.length ? product.options.map((option) => ({ ...conOpcion(product, option), cost: option.cost ?? 0 })) : [product]))
/** Avisa aunque sea una sola de sus opciones la que se está acabando. */
export const quedaPoco = (product: Product) => menosQueda(product) <= LOW_STOCK

/** Números del día que usan Inicio, Cobros y el menú. */
export function resumen(data: AdminData) {
  const today = todayIso()
  const monthPrefix = today.slice(0, 7)
  const openInvoices = data.invoices.filter((invoice) => invoice.status !== 'Cancelada')
  const visibleInvoiceIds = new Set(data.invoices.map((invoice) => invoice.id))
  const visiblePayments = data.payments.filter((payment) => visibleInvoiceIds.has(payment.invoiceId))
  const upcoming = data.appointments.filter((item) => item.date >= today && item.status !== 'Cancelada' && item.status !== 'Completada').sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
  const goods = data.products.filter((product) => product.kind === 'producto')
  // Unidades en existencia sin una compra registrada detrás: al venderse,
  // su costo cuenta como RD$0 y la ganancia sale más alta de lo real.
  const remaining = new Map<string, number>()
  for (const purchase of data.purchases) { const clave = claveDe(purchase.productId, purchase.optionId); remaining.set(clave, (remaining.get(clave) ?? 0) + purchase.remainingQuantity) }
  const vendibles = vendiblesDe(goods)
  return {
    today, openInvoices, visiblePayments, upcoming, goods, vendibles,
    services: data.products.filter((product) => product.kind === 'servicio'),
    pendingBalance: openInvoices.reduce((sum, invoice) => sum + saldoDe(invoice), 0),
    owing: openInvoices.filter((invoice) => invoice.paid < invoice.total),
    collectedMonth: visiblePayments.filter((payment) => localIso(new Date(payment.createdAt)).startsWith(monthPrefix)).reduce((sum, payment) => sum + payment.amount, 0),
    todayAppointments: data.appointments.filter((item) => item.date === today && item.status !== 'Cancelada').sort((a, b) => a.time.localeCompare(b.time)),
    toConfirm: upcoming.filter((item) => item.status === 'Pendiente'),
    openOrders: data.orders.filter((order) => order.status === 'Pendiente' || order.status === 'Preparando'),
    lowStock: vendibles.filter((product) => product.active && product.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock),
    uncosted: vendibles.filter((product) => product.stock > (remaining.get(claveProducto(product)) ?? 0) && product.cost === 0),
    trashCount: data.trash.products.length + data.trash.orders.length + data.trash.appointments.length + data.trash.customers.length + data.trash.invoices.length + data.trash.images.length,
  }
}
export type Resumen = ReturnType<typeof resumen>

// ─── Lo que cada pantalla puede usar ───
export type Panel = {
  data: AdminData; r: Resumen; plan: Plan; demo: boolean; can: (funcion: Funcion) => boolean; ocupado: boolean
  ir: (tab: Tab, filtro?: string) => void
  avisar: (aviso: Aviso) => void; confirmar: (pregunta: Pregunta) => Promise<boolean>
  run: (action: () => Promise<unknown>, success?: string) => Promise<boolean>
  refrescar: () => Promise<void>
  facturaDe: (tipo: 'pedido' | 'cita', id: number) => Invoice | null
  abonosDe: (invoiceId: number) => Payment[]
  docDe: (invoice: Invoice) => Doc
  cambiarEstado: (kind: 'order' | 'appointment', item: Order | Appointment, status: string, paymentStatus: string) => Promise<void>
  borrarRegistro: (kind: 'order' | 'appointment', item: Order | Appointment) => void
  anularFactura: (invoice: Invoice) => void; borrarFactura: (invoice: Invoice) => void
  borrarArticulo: (product: Product) => void; alternarVisible: (product: Product) => void
  borrarCliente: (customer: Customer) => void; borrarCompra: (purchase: Purchase) => void; borrarGasto: (expense: Expense) => void
  verPedido: (order: Order) => void; verCita: (item: Appointment) => void; verFactura: (invoice: Invoice) => void; verCliente: (customer: Customer) => void; verCompras: (product: Product) => void
  abonar: (invoice: Invoice) => void; editarArticulo: (product: Product) => void; nuevoArticulo: (kind: string) => void
  reponer: (product?: Product) => void; vender: (product?: Product) => void; nuevoGasto: () => void
  nuevaCita: (datos?: Partial<AppointmentDraft>) => void; editarCliente: (customer?: Customer) => void
}
export const PanelContexto = createContext<Panel | null>(null)
export const usePanel = () => useContext(PanelContexto)!

/** Guarda el último valor para que una ventana no se vacíe mientras se cierra. */
export function useUltimo<T>(valor: T | null): T | null {
  const ultimo = useRef<T | null>(valor)
  useEffect(() => { if (valor !== null) ultimo.current = valor }, [valor])
  return valor ?? ultimo.current
}
