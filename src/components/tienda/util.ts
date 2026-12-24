// Datos y textos que comparten las piezas de la tienda. La lógica es la misma
// de siempre (claves del teléfono, fechas, pasos): aquí solo está ordenada.
import type { getMyHistory } from '@/lib/store'
import { formatMoney } from '@/lib/money'
import { precioMenor, variosPrecios, type Escogido, type Opcion } from '@/lib/opciones'
import { RESPALDO } from '../ui'

/** Un servicio, un producto o, cuando ya se escogió, una opción de ese producto (ver src/lib/opciones.ts). */
export type Articulo = Escogido & { options?: Opcion[]; id: number; kind: string; name: string; category: string; description: string; price: number; originalPrice: number; stock: number; durationMinutes: number; image: string; images?: string[]; featured: boolean; guaranteeDays?: number }

/** Precio para la pantalla: igual que siempre, sin «.00» cuando es exacto. */
export const dinero = (centavos: number) => formatMoney(centavos).replace(/\.00$/, '')
export const BOLSA_CLAVE = 'tienda-bolsa'
export const usuario = (valor: string) => (valor || '').trim().replace(/^@+/, '')
export const numeroWa = (valor: string) => (valor || '').replace(/\D/g, '')
/** «+1 (809) 555-0100» para leer el número. */
export const telefonoBonito = (valor: string) => { const d = numeroWa(valor); return d.length === 11 && d.startsWith('1') ? `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : valor }
/** Un producto o servicio con precio 0 sale como «Precio a consultar» (no «RD$0.00»). */
export const textoPrecio = (centavos: number) => (centavos > 0 ? dinero(centavos) : 'Precio a consultar')
/** «RD$480», o «Desde RD$480» si sus opciones tienen precios distintos. */
export const precioTexto = (a: Articulo) => `${variosPrecios(a) ? 'Desde ' : ''}${textoPrecio(precioMenor(a))}`
export const enRebaja = (a: { price: number; originalPrice: number }) => a.price > 0 && a.originalPrice > a.price

// Fecha local (no UTC), para que después de las 8 p. m. no salga mañana.
export const aIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const hoyLocal = () => aIso(new Date())
const deIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null }
const formato = (fecha: Date | null, opciones: Intl.DateTimeFormatOptions) => (fecha ? new Intl.DateTimeFormat('es-DO', opciones).format(fecha) : '')
export const fechaLarga = (iso: string) => formato(deIso(iso), { weekday: 'long', day: 'numeric', month: 'long' }) || iso
export const diaCorto = (iso: string) => ({ dia: formato(deIso(iso), { day: 'numeric' }), mes: formato(deIso(iso), { month: 'short' }).replace('.', ''), semana: formato(deIso(iso), { weekday: 'long' }) })
export const horaBonita = (hora: string) => { const [h, min] = hora.split(':').map(Number); return Number.isNaN(h) ? hora : `${((h + 11) % 12) + 1}:${String(min || 0).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}` }
/** Para que «6:00 p. m.» no se parta entre dos líneas. */
export const sinPartir = (texto: string) => texto.replace(/(\d) ([ap])\. m\./g, '$1\u00a0$2.\u00a0m.')
export const diasTexto = (dias: number) => `${dias} ${dias === 1 ? 'día' : 'días'}`
/** Fecha de la cita + días de retoque → «8 de noviembre». */
export const masDias = (iso: string, dias: number) => { const d = deIso(iso); if (d) d.setDate(d.getDate() + dias); return formato(d, { day: 'numeric', month: 'long' }) }
export const duracion = (minutos: number) => { const h = Math.floor(minutos / 60); const m = minutos % 60; return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min` }

/** Las fotos de un servicio, la principal primero y sin repetir. Un producto
 * enseña UNA sola: las demás van en sus opciones, cada una con su precio. */
export const fotosDe = (a: { kind: string; image: string; images?: string[] }) => { if (a.kind === 'producto') return [a.image || RESPALDO]; const lista = [a.image, ...(a.images ?? [])].filter(Boolean); return lista.length ? [...new Set(lista)] : [RESPALDO] }

/** Para buscar sin tildes ni mayúsculas. */
export const sinTildes = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Donde se busca: el nombre, la categoría, la descripción y sus opciones. */
export const textoDe = (a: Articulo) => sinTildes(`${a.name} ${a.category} ${a.description} ${(a.options ?? []).map((option) => option.name).join(' ')}`)

// ─── Buscar, filtrar y ordenar productos ───
export type Orden = 'destacados' | 'menor' | 'mayor' | 'nombre'
export const ORDENES: Array<[Orden, string]> = [['destacados', 'Destacados'], ['menor', 'Menor precio'], ['mayor', 'Mayor precio'], ['nombre', 'Nombre']]
export type Filtros = { busca: string; categoria: string; precio: string; hay: boolean; rebaja: boolean; orden: Orden }
export const SIN_FILTROS: Filtros = { busca: '', categoria: 'Todos', precio: '', hay: false, rebaja: false, orden: 'destacados' }

// El precio en tres tramos redondos, sacados de lo que hay en la tienda. Se
// guarda como «desde-hasta» en pesos: «-250», «250-400» o «400-».
export function tramosDePrecio(lista: Articulo[]): string[] {
  const precios = lista.map((a) => precioMenor(a) / 100).filter((n) => n > 0).sort((a, b) => a - b)
  if (precios.length < 9) return []
  const redondo = (n: number) => { const paso = 5 * 10 ** (Math.floor(Math.log10(n)) - 1); return Math.round(n / paso) * paso }
  const uno = redondo(precios[Math.floor(precios.length / 3)]); const dos = redondo(precios[Math.floor(precios.length * 2 / 3)])
  if (!(uno > 0) || dos <= uno) return []
  return [`-${uno}`, `${uno}-${dos}`, `${dos}-`].filter((tramo) => lista.some((a) => enTramo(a, tramo)))
}
const limites = (tramo: string) => tramo.split('-').map(Number) as [number, number]
const esTramo = (texto: string) => /^(\d+)?-(\d+)?$/.test(texto) && texto !== '-'
function enTramo(a: Articulo, tramo: string) {
  if (!tramo) return true
  const [desde, hasta] = limites(tramo); const precio = precioMenor(a) / 100
  return precio > desde && (!hasta || precio <= hasta)
}
export function nombreTramo(tramo: string) {
  const [desde, hasta] = limites(tramo)
  return !desde ? `Hasta ${dinero(hasta * 100)}` : !hasta ? `Más de ${dinero(desde * 100)}` : `${dinero(desde * 100)} a ${dinero(hasta * 100)}`
}

export function filtrar(lista: Articulo[], f: Filtros, conExistencia: boolean) {
  const palabras = sinTildes(f.busca).split(/\s+/).filter(Boolean)
  const salen = lista.filter((a) => {
    if (f.categoria !== 'Todos' && a.category !== f.categoria) return false
    if ((f.hay && a.stock === 0) || (f.rebaja && !enRebaja(a)) || !enTramo(a, f.precio)) return false
    const texto = textoDe(a)
    return palabras.every((p) => texto.includes(p))
  })
  const precio = (a: Articulo) => (a.price > 0 ? precioMenor(a) : f.orden === 'menor' ? Infinity : -1)
  if (f.orden === 'menor') salen.sort((a, b) => precio(a) - precio(b))
  else if (f.orden === 'mayor') salen.sort((a, b) => precio(b) - precio(a))
  else if (f.orden === 'nombre') salen.sort((a, b) => a.name.localeCompare(b.name, 'es'))
  else salen.sort((a, b) => Number(conExistencia && a.stock === 0) - Number(conExistencia && b.stock === 0) || Number(b.featured) - Number(a.featured))
  return salen
}

// Lo que se está mirando también va en la dirección: se puede recargar,
// compartir o volver con «Atrás» sin perderlo.
export function leerFiltros(direccion: string, lista: Articulo[]): Filtros {
  const d = new URLSearchParams(direccion); const categoria = d.get('categoria') ?? ''; const orden = d.get('orden') as Orden; const precio = d.get('precio') ?? ''
  return { busca: (d.get('buscar') ?? '').slice(0, 80), categoria: lista.some((a) => a.category === categoria) ? categoria : 'Todos', precio: esTramo(precio) ? precio : '', hay: d.has('disponibles'), rebaja: d.has('rebajados'), orden: ORDENES.some(([id]) => id === orden) ? orden : 'destacados' }
}
export function escribirFiltros(f: Filtros, direccion: string) {
  const d = new URLSearchParams(direccion)
  const poner = (clave: string, valor: string) => (valor ? d.set(clave, valor) : d.delete(clave))
  poner('categoria', f.categoria === 'Todos' ? '' : f.categoria); poner('buscar', f.busca.trim()); poner('precio', f.precio)
  poner('disponibles', f.hay ? '1' : ''); poner('rebajados', f.rebaja ? '1' : ''); poner('orden', f.orden === 'destacados' ? '' : f.orden)
  const texto = d.toString()
  return texto ? `?${texto}` : ''
}

// ─── El horario que escribe la dueña ───
// «Lunes a sábado, de 9:00 a. m. a 6:00 p. m.» se convierte en los días y las
// horas que se ofrecen al agendar. Si no se entiende, se ofrece todo el día:
// la hora siempre queda sujeta a confirmación.
const SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
export function leerHorario(texto: string) {
  const t = sinTildes(texto || '')
  const rango = /(domingo|lunes|martes|miercoles|jueves|viernes|sabado)s?\s+a\s+(domingo|lunes|martes|miercoles|jueves|viernes|sabado)s?/.exec(t)
  let dias: number[] | null = null
  if (rango) { dias = []; for (let d = SEMANA.indexOf(rango[1]), n = 0; n < 7; n += 1, d = (d + 1) % 7) { dias.push(d); if (d === SEMANA.indexOf(rango[2])) break } }
  // Otro día nombrado aparte («…, domingos de 10 a 2») también abre.
  if (dias) SEMANA.forEach((nombre, d) => { if (t.replace(rango![0], '').includes(nombre)) dias!.push(d) })
  const horas = [...t.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(a|p)\.?\s*m\b/g)].map((h) => ((Number(h[1]) % 12) + (h[3] === 'p' ? 12 : 0)) * 60 + Number(h[2] || 0))
  const bien = horas.length === 2 && horas[1] - horas[0] >= 60
  return { dias, abre: bien ? horas[0] : 8 * 60, cierra: bien ? horas[1] : 19 * 60, seguro: bien }
}
export const abreEse = (iso: string, dias: number[] | null) => { const d = deIso(iso); return !d || !dias || dias.includes(d.getDay()) }
const dosCifras = (n: number) => String(n).padStart(2, '0')
/** Las horas que se pueden pedir: cada media hora, que el servicio termine antes de cerrar y, si es hoy, que no hayan pasado. */
export function horasPara(horario: { abre: number; cierra: number }, minutos: number, iso: string) {
  const ahora = new Date(); const desde = iso === hoyLocal() ? ahora.getHours() * 60 + ahora.getMinutes() : -1
  const lista: string[] = []
  for (let m = horario.abre; m + Math.max(30, minutos) <= horario.cierra; m += 30) if (m > desde) lista.push(`${dosCifras(Math.floor(m / 60))}:${dosCifras(m % 60)}`)
  return lista
}

// ─── Revisar los datos antes de enviar ───
export const revisarNombre = (v: string) => (v.trim().length >= 2 ? '' : 'Escribe tu nombre.')
export const revisarTelefono = (v: string) => (v.replace(/\D/g, '').length >= 10 ? '' : v.trim() ? 'Faltan números. Ejemplo: 809 555 0100.' : 'Escribe tu número de WhatsApp.')
export const revisarCorreo = (v: string) => (!v.trim() || /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Revisa el correo. Ejemplo: nombre@correo.com.')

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
