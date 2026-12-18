// Datos y textos que comparten las piezas de la tienda. La lógica es la misma
// de siempre (claves del teléfono, fechas, pasos): aquí solo está ordenada.
import type { getMyHistory } from '@/lib/store'
import { formatMoney } from '@/lib/money'
import { RESPALDO } from '../ui'

export type Articulo = { id: number; kind: string; name: string; category: string; description: string; price: number; originalPrice: number; stock: number; durationMinutes: number; image: string; images?: string[]; featured: boolean; guaranteeDays?: number }

export const dinero = formatMoney
export const BOLSA_CLAVE = 'tienda-bolsa'
export const usuario = (valor: string) => (valor || '').trim().replace(/^@+/, '')
export const numeroWa = (valor: string) => (valor || '').replace(/\D/g, '')
/** «+1 (809) 555-0100» para leer el número. */
export const telefonoBonito = (valor: string) => { const d = numeroWa(valor); return d.length === 11 && d.startsWith('1') ? `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : valor }
/** Un producto o servicio con precio 0 sale como «Precio a consultar» (no «RD$0.00»). */
export const textoPrecio = (centavos: number) => (centavos > 0 ? dinero(centavos) : 'Precio a consultar')
export const enRebaja = (a: { price: number; originalPrice: number }) => a.price > 0 && a.originalPrice > a.price

// Fecha local (no UTC), para que después de las 8 p. m. no salga mañana.
export const aIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const hoyLocal = () => aIso(new Date())
const deIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null }
const formato = (fecha: Date | null, opciones: Intl.DateTimeFormatOptions) => (fecha ? new Intl.DateTimeFormat('es-DO', opciones).format(fecha) : '')
export const fechaLarga = (iso: string) => formato(deIso(iso), { weekday: 'long', day: 'numeric', month: 'long' }) || iso
export const diaCorto = (iso: string) => ({ dia: formato(deIso(iso), { day: 'numeric' }), mes: formato(deIso(iso), { month: 'short' }).replace('.', ''), semana: formato(deIso(iso), { weekday: 'long' }) })
export const horaBonita = (hora: string) => { const [h, min] = hora.split(':').map(Number); return Number.isNaN(h) ? hora : `${((h + 11) % 12) + 1}:${String(min || 0).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}` }
export const diasTexto = (dias: number) => `${dias} ${dias === 1 ? 'día' : 'días'}`
/** Fecha de la cita + días de retoque → «8 de noviembre». */
export const masDias = (iso: string, dias: number) => { const d = deIso(iso); if (d) d.setDate(d.getDate() + dias); return formato(d, { day: 'numeric', month: 'long' }) }
export const duracion = (minutos: number) => { const h = Math.floor(minutos / 60); const m = minutos % 60; return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min` }

/** Todas las fotos del artículo: la principal primero, sin repetir. */
export const fotosDe = (a: { image: string; images?: string[] }) => { const lista = [a.image, ...(a.images ?? [])].filter(Boolean); return lista.length ? [...new Set(lista)] : [RESPALDO] }

/** Para buscar sin tildes ni mayúsculas. */
export const sinTildes = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// ─── Mis citas y pedidos (plan Completo) ───
// El teléfono guarda el número y la clave secreta de cada cita y pedido, y los
// datos de la clienta para no escribirlos otra vez.
const HISTORIAL_CLAVE = 'tienda-mis-citas-pedidos'
const CLIENTA_CLAVE = 'tienda-clienta'
export type Llave = { number: string; token: string }
export type Llaves = { orders: Llave[]; appointments: Llave[] }
export type DatosClienta = { name: string; phone: string; email: string; address: string }
export type Historial = Awaited<ReturnType<typeof getMyHistory>>
export type MiPedido = Historial['orders'][number]
export type MiCita = Historial['appointments'][number]
const validas = (lista: unknown): Llave[] => (Array.isArray(lista) ? lista : []).filter((item) => item && typeof item.number === 'string' && typeof item.token === 'string' && item.token.length >= 32).slice(0, 30)
export function leerLlaves(): Llaves {
  try {
    const guardado = JSON.parse(localStorage.getItem(HISTORIAL_CLAVE) || '{}')
    return { orders: validas(guardado?.orders), appointments: validas(guardado?.appointments) }
  } catch { return { orders: [], appointments: [] } }
}
export function guardarLlave(tipo: keyof Llaves, llave: Llave) {
  const llaves = leerLlaves()
  llaves[tipo] = [llave, ...llaves[tipo].filter((item) => item.number !== llave.number)].slice(0, 30)
  try { localStorage.setItem(HISTORIAL_CLAVE, JSON.stringify(llaves)) } catch { /* sin almacenamiento */ }
}
export function leerClienta(): DatosClienta | null {
  try {
    const g = JSON.parse(localStorage.getItem(CLIENTA_CLAVE) || 'null')
    return g && typeof g.name === 'string' ? { name: g.name, phone: String(g.phone || ''), email: String(g.email || ''), address: String(g.address || '') } : null
  } catch { return null }
}
export function guardarClienta(datos: Partial<DatosClienta>) {
  const todo = { ...(leerClienta() ?? { name: '', phone: '', email: '', address: '' }), ...Object.fromEntries(Object.entries(datos).filter(([, valor]) => valor)) }
  try { localStorage.setItem(CLIENTA_CLAVE, JSON.stringify(todo)) } catch { /* sin almacenamiento */ }
  return todo as DatosClienta
}

export const PASOS_PEDIDO = ['Recibido', 'En preparación', 'En camino', 'Entregado']
export const PASO_PEDIDO: Record<string, number> = { Pendiente: 0, Preparando: 1, Enviado: 2, Entregado: 3 }
export const PASOS_CITA = ['Solicitada', 'Confirmada', 'Realizada']
export const PASO_CITA: Record<string, number> = { Pendiente: 0, Confirmada: 1, Completada: 2 }
