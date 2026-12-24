// Piezas que se repiten en las pantallas del panel: menú de acciones, estados,
// filtros, páginas, cifras, gráfico, miniaturas y candados de plan.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as TeclaReact, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, Lock, MoreVertical, ReceiptText, Search, Share2, X } from 'lucide-react'
import { NOMBRE_PLAN, planMinimo, type Funcion, type Plan } from '@/lib/plan'
import { Foto, Girando, WhatsApp } from '../ui'
import { dinero, localIso, nombreFactura, saldoDe, tonoDe, usePanel, withInvoiceLib, type Doc, type Invoice, type Product } from './comun'

// ─── Menú de acciones (los tres puntitos) ──────────────────────────────
export type Accion = { texto: string; icono: ReactNode; alTocar?: () => void; href?: string; peligro?: boolean; apagada?: boolean; nota?: string } | false | null | undefined
export function Menu({ acciones, nombre, children, className = 'btn-icono' }: { acciones: Accion[]; nombre: string; children?: ReactNode; className?: string }) {
  const [abierto, setAbierto] = useState(false)
  const [lugar, setLugar] = useState<{ top: number; left: number } | null>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const visibles = acciones.filter(Boolean) as Exclude<Accion, false | null | undefined>[]
  const cerrar = (conFoco = true) => { setAbierto(false); setLugar(null); if (conFoco) boton.current?.focus({ preventScroll: true }) }

  useLayoutEffect(() => {
    if (!abierto || !boton.current || !lista.current) return
    const b = boton.current.getBoundingClientRect(); const l = lista.current.getBoundingClientRect()
    const abajo = b.bottom + 6 + l.height < window.innerHeight - 8
    setLugar({ top: abajo ? b.bottom + 6 : Math.max(8, b.top - l.height - 6), left: Math.min(Math.max(8, b.right - l.width), window.innerWidth - l.width - 8) })
    lista.current.querySelector<HTMLElement>('[role=menuitem]:not([aria-disabled=true])')?.focus({ preventScroll: true })
  }, [abierto])

  useEffect(() => {
    if (!abierto) return
    const fuera = (event: Event) => { const t = event.target as Node; if (!lista.current?.contains(t) && !boton.current?.contains(t)) cerrar(false) }
    const tecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopImmediatePropagation(); event.preventDefault(); cerrar(); return }
      if (event.key === 'Tab') { event.stopImmediatePropagation(); event.preventDefault(); cerrar(); return }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
      event.preventDefault(); event.stopImmediatePropagation()
      const items = Array.from(lista.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([aria-disabled=true])') ?? [])
      const en = items.indexOf(document.activeElement as HTMLElement)
      items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (en + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    }
    // Se cierra si la página se mueve de verdad, no por el último empujón del dedo.
    const altura = boton.current?.getBoundingClientRect().top ?? 0
    const mover = () => cerrar(false)
    const rodar = () => { if (Math.abs((boton.current?.getBoundingClientRect().top ?? 0) - altura) > 12) cerrar(false) }
    document.addEventListener('pointerdown', fuera, true)
    document.addEventListener('keydown', tecla, true)
    window.addEventListener('resize', mover)
    document.addEventListener('scroll', rodar, true)
    return () => { document.removeEventListener('pointerdown', fuera, true); document.removeEventListener('keydown', tecla, true); window.removeEventListener('resize', mover); document.removeEventListener('scroll', rodar, true) }
  }, [abierto])

  return <>
    <button ref={boton} type="button" className={className} aria-haspopup="menu" aria-expanded={abierto} aria-label={children ? undefined : nombre} onClick={() => (abierto ? cerrar() : setAbierto(true))}>{children ?? <MoreVertical size={20} aria-hidden="true" />}</button>
    {abierto && createPortal(<div ref={lista} className="menu" role="menu" aria-label={nombre} style={lugar ?? { top: 0, left: 0, visibility: 'hidden' }} data-listo={!!lugar}>
      {visibles.map((accion) => {
        const contenido = <>{accion.icono}<span>{accion.texto}{accion.nota && <small>{accion.nota}</small>}</span></>
        return accion.href
          ? <a key={accion.texto} role="menuitem" tabIndex={-1} href={accion.href} target="_blank" rel="noreferrer" onClick={() => cerrar(false)}>{contenido}</a>
          : <button key={accion.texto} type="button" role="menuitem" tabIndex={-1} aria-disabled={accion.apagada || undefined} data-peligro={accion.peligro || undefined} onClick={() => { if (accion.apagada) return; cerrar(); accion.alTocar?.() }}>{contenido}</button>
      })}
    </div>, document.body)}
  </>
}

// ─── Estados ───────────────────────────────────────────────────────────
/** Estado que se cambia ahí mismo. Muestra el nuevo valor mientras se guarda. */
export function SelectEstado({ valor, opciones, nombre, alCambiar, texto = (opcion) => opcion }: { valor: string; opciones: string[]; nombre: string; alCambiar: (nuevo: string) => Promise<void>; texto?: (opcion: string) => string }) {
  const [guardando, setGuardando] = useState<string | null>(null)
  const visto = guardando ?? valor
  return <span className="sel-estado" data-tono={tonoDe(visto)} data-ocupado={!!guardando}>
    {guardando && <Girando />}
    <select aria-label={nombre} value={visto} disabled={!!guardando} onChange={async (event) => { const nuevo = event.target.value; setGuardando(nuevo); try { await alCambiar(nuevo) } finally { setGuardando(null) } }}>{opciones.map((opcion) => <option key={opcion} value={opcion}>{texto(opcion)}</option>)}</select>
  </span>
}
export const Estado = ({ valor, texto }: { valor: string; texto?: string }) => <span className="estado" data-tono={tonoDe(valor)}>{texto ?? valor}</span>
export const EstadoFactura = ({ invoice }: { invoice: Invoice }) => <Estado valor={invoice.status} texto={nombreFactura(invoice.status)} />

/** La factura en pocas palabras, para las listas de pedidos y citas. Si ya lo
 * dice el estado del pago (pagado completo, o nada todavía), no se repite. */
export function NotaFactura({ invoice, pago }: { invoice: Invoice | null; pago: string }) {
  if (!invoice) return null
  const saldo = saldoDe(invoice)
  if (invoice.status !== 'Cancelada' && (pago === 'Pagado' ? saldo === 0 : invoice.paid === 0)) return null
  const texto = invoice.status === 'Cancelada' ? 'Factura anulada' : saldo === 0 ? 'Factura pagada' : invoice.paid > 0 ? `Abonó ${dinero(invoice.paid)}, falta ${dinero(saldo)}` : `Falta ${dinero(saldo)}`
  return <span className="nota-factura" data-debe={invoice.status !== 'Cancelada' && saldo > 0}><ReceiptText size={15} aria-hidden="true" />{texto}</span>
}

/** Cuánto se ha pagado de una factura, en una línea. */
export function Pagado({ invoice }: { invoice: Invoice }) {
  const parte = invoice.total > 0 ? Math.min(100, Math.round((invoice.paid / invoice.total) * 100)) : 100
  return <span className="pagado" data-anulada={invoice.status === 'Cancelada'} aria-hidden="true"><i style={{ width: `${parte}%` }} /></span>
}

// ─── Buscar, filtrar, ordenar y pasar páginas ──────────────────────────
export function BuscarEnLista({ valor, alCambiar, texto }: { valor: string; alCambiar: (valor: string) => void; texto: string }) {
  return <div className="buscar-lista"><Search size={19} aria-hidden="true" /><input type="search" className="entrada" enterKeyHint="search" aria-label={texto} placeholder={texto} value={valor} onChange={(event) => alCambiar(event.target.value)} />{valor && <button type="button" aria-label="Borrar búsqueda" onClick={() => alCambiar('')}><X size={18} aria-hidden="true" /></button>}</div>
}
export function Filtros({ valor, alCambiar, opciones, nombre }: { valor: string; alCambiar: (valor: string) => void; opciones: Array<[string, string, number?] | false>; nombre: string }) {
  return <div className="filtros" role="group" aria-label={nombre}>{(opciones.filter(Boolean) as Array<[string, string, number?]>).map(([id, texto, cuenta]) => <button key={id} type="button" aria-pressed={valor === id} onClick={() => alCambiar(id)}>{texto}{cuenta !== undefined && <b>{cuenta}</b>}</button>)}</div>
}
export function Orden({ valor, alCambiar, opciones }: { valor: string; alCambiar: (valor: string) => void; opciones: Array<[string, string]> }) {
  return <label className="orden"><span className="solo-lector">Ordenar</span><select className="entrada" value={valor} onChange={(event) => alCambiar(event.target.value)}>{opciones.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}</select></label>
}
export function Segmentos<T extends string>({ valor, alCambiar, opciones, nombre }: { valor: T; alCambiar: (valor: T) => void; opciones: Array<[T, ReactNode]>; nombre: string }) {
  return <div className="segmentos" role="group" aria-label={nombre}>{opciones.map(([id, texto]) => <button key={id} type="button" aria-pressed={valor === id} onClick={() => alCambiar(id)}>{texto}</button>)}</div>
}

/** Corta una lista larga en páginas. Vuelve a la primera cuando cambia `clave`. */
export function usePaginas<T>(lista: T[], clave: string, porPagina = 15) {
  const [estado, setEstado] = useState({ clave, pagina: 1 })
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina))
  const pagina = Math.min(estado.clave === clave ? estado.pagina : 1, paginas)
  const inicio = (pagina - 1) * porPagina
  const tope = useRef<HTMLElement | null>(null)
  const cambiar = (nueva: number) => { setEstado({ clave, pagina: nueva }); tope.current?.scrollIntoView({ block: 'start' }) }
  const control = paginas > 1 && <nav className="paginas" aria-label="Páginas">
    <button type="button" className="btn btn-2 btn-ch" disabled={pagina === 1} onClick={() => cambiar(pagina - 1)}><ChevronLeft size={18} aria-hidden="true" />Anterior</button>
    <span className="cifra">{inicio + 1} a {Math.min(inicio + porPagina, lista.length)} de {lista.length}</span>
    <button type="button" className="btn btn-2 btn-ch" disabled={pagina === paginas} onClick={() => cambiar(pagina + 1)}>Siguiente<ChevronRight size={18} aria-hidden="true" /></button>
  </nav>
  return { trozo: lista.slice(inicio, inicio + porPagina), control, tope: (nodo: HTMLElement | null) => { tope.current = nodo } }
}

// ─── Cifras ────────────────────────────────────────────────────────────
/** El largo del número, para que la letra baje de tamaño antes que cortarlo. */
export const largo = (valor: ReactNode) => ({ '--n': String(valor).length }) as CSSProperties

export function Cifras({ lista }: { lista: Array<{ titulo: string; valor: ReactNode; nota?: ReactNode; alTocar?: () => void } | false> }) {
  return <div className="cifras">{(lista.filter(Boolean) as Array<{ titulo: string; valor: ReactNode; nota?: ReactNode; alTocar?: () => void }>).map((c) => c.alTocar
    ? <button key={c.titulo} type="button" onClick={c.alTocar}><span>{c.titulo}</span><strong style={largo(c.valor)}>{c.valor}</strong>{c.nota && <small>{c.nota}</small>}</button>
    : <div key={c.titulo}><span>{c.titulo}</span><strong style={largo(c.valor)}>{c.valor}</strong>{c.nota && <small>{c.nota}</small>}</div>)}</div>
}

export function Mini({ product, forma }: { product?: Pick<Product, 'image' | 'kind'> | null; forma?: 'foto' | 'repisa' }) {
  return <span className="mini" data-forma={forma ?? (product?.kind === 'servicio' ? 'foto' : 'repisa')}><Foto src={product?.image} alt="" sizes="64px" /></span>
}

export const BotonWa = ({ href, nombre }: { href: string; nombre: string }) => href
  ? <a className="btn-icono btn-icono-wa" href={href} target="_blank" rel="noreferrer" aria-label={`Escribir a ${nombre} por WhatsApp`} title="WhatsApp"><WhatsApp size={21} /></a>
  : <span className="btn-icono btn-icono-wa" aria-hidden="true" data-apagado="true"><WhatsApp size={21} /></span>

export function Nada({ icono, titulo, texto, children }: { icono: ReactNode; titulo: string; texto?: string; children?: ReactNode }) {
  return <div className="vacio">{icono}<h3>{titulo}</h3>{texto && <p>{texto}</p>}{children}</div>
}

// ─── Descargar y compartir documentos ──────────────────────────────────
export function useDocumento() {
  const { avisar } = usePanel()
  const [trabajando, setTrabajando] = useState('')
  const hacer = async (clave: string, tarea: Parameters<typeof withInvoiceLib>[0]) => {
    setTrabajando(clave)
    if (!await withInvoiceLib(tarea)) avisar({ tono: 'peligro', titulo: 'No pudimos generar el documento', texto: 'Revisa el internet e intenta de nuevo.' })
    setTrabajando('')
  }
  return { trabajando, hacer }
}
export function BotonesDoc({ doc }: { doc: Doc }) {
  const { trabajando, hacer } = useDocumento()
  return <>
    <button type="button" className="btn btn-2 btn-ch" disabled={!!trabajando} onClick={() => hacer('pdf', (lib) => lib.downloadInvoicePdf(doc))}>{trabajando === 'pdf' ? <Girando /> : <Download size={17} aria-hidden="true" />}Descargar</button>
    <button type="button" className="btn btn-2 btn-ch" disabled={!!trabajando} onClick={() => hacer('compartir', (lib) => lib.shareInvoice(doc))}>{trabajando === 'compartir' ? <Girando /> : <Share2 size={17} aria-hidden="true" />}Compartir</button>
  </>
}

// ─── Lo que el plan no trae ────────────────────────────────────────────
// En la web de un cliente no sale; en la demo sale con un candado y
// «Disponible en el plan …» para que se vea lo que se gana al subir.
export function PantallaCandado({ titulo, texto, plan }: { titulo: string; texto: string; plan: Plan }) {
  return <section className="candado-pantalla"><div>
    <Lock size={26} aria-hidden="true" />
    <h2>{titulo}</h2>
    <p>{texto}</p>
    <p><strong>Disponible en el plan {NOMBRE_PLAN[plan]}</strong></p>
    <a className="btn btn-1" href="https://gadrnet.com" target="_blank" rel="noopener noreferrer">Ver precios</a>
  </div></section>
}
export const Candado = ({ funcion, texto }: { funcion: Funcion; texto: string }) => <span className="candado"><Lock size={15} aria-hidden="true" />{texto}: disponible en el plan {NOMBRE_PLAN[planMinimo(funcion)]}</span>

// ─── Gráfico de lo cobrado ─────────────────────────────────────────────
// Suma los abonos (lo que de verdad entró) por día, semana o mes, separados en
// servicios y productos. Colores revisados para daltonismo; los mismos números
// están en la tabla de abajo, para quien no pueda ver el gráfico.
type Periodo = 'dias' | 'semanas' | 'meses'
type Columna = { clave: string; corto: string; largo: string; servicios: number; productos: number }
const PERIODOS: Record<Periodo, { cuantos: number; texto: string; antes: string }> = {
  dias: { cuantos: 14, texto: 'en los últimos 14 días', antes: 'los 14 días de antes' },
  semanas: { cuantos: 8, texto: 'en las últimas 8 semanas', antes: 'las 8 semanas de antes' },
  meses: { cuantos: 6, texto: 'en los últimos 6 meses', antes: 'los 6 meses de antes' },
}
const formato = (fecha: Date, opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-DO', opciones).format(fecha).replace('.', '')
const inicioDe = (fecha: Date, periodo: Periodo, atras = 0) => {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  if (periodo === 'meses') return new Date(d.getFullYear(), d.getMonth() - atras, 1)
  if (periodo === 'semanas') d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  d.setDate(d.getDate() - atras * (periodo === 'semanas' ? 7 : 1))
  return d
}
/** Tope redondo para el eje: 1, 2, 2.5 o 5 por la potencia de 10 que toque. */
const pasoBonito = (maximo: number) => { const bruto = Math.max(maximo, 300) / 3; const base = 10 ** Math.floor(Math.log10(bruto)); return [1, 2, 2.5, 5, 10].map((n) => n * base).find((n) => n >= bruto)! }
const ejeTexto = (pesos: number, tope: number) => (tope >= 10000 ? (pesos ? `${(pesos / 1000).toLocaleString('en-US')} mil` : '0') : pesos.toLocaleString('en-US'))

export function GraficoCobros({ inicial = 'dias' }: { inicial?: Periodo }) {
  const { data, r } = usePanel()
  const [periodo, setPeriodo] = useState<Periodo>(inicial)
  const [activa, setActiva] = useState<number | null>(null)
  const cols = useRef<HTMLDivElement>(null)
  const { columnas, total, antes } = useMemo(() => {
    const n = PERIODOS[periodo].cuantos; const hoy = new Date()
    const tipo = new Map(data.invoices.map((invoice) => [invoice.id, invoice.sourceType]))
    const lista: Columna[] = []
    for (let i = n - 1; i >= 0; i -= 1) {
      const d = inicioDe(hoy, periodo, i)
      const fin = new Date(d); fin.setDate(fin.getDate() + 6)
      lista.push({
        clave: localIso(d), servicios: 0, productos: 0,
        corto: periodo === 'meses' ? formato(d, { month: 'short' }) : periodo === 'semanas' ? formato(d, { day: 'numeric', month: 'short' }).replace(' de ', ' ') : formato(d, { day: 'numeric' }),
        largo: periodo === 'meses' ? formato(d, { month: 'long', year: 'numeric' }) : periodo === 'semanas' ? `${formato(d, { day: 'numeric', month: 'short' })} al ${formato(fin, { day: 'numeric', month: 'short' })}` : formato(d, { weekday: 'long', day: 'numeric', month: 'long' }),
      })
    }
    const porClave = new Map(lista.map((columna) => [columna.clave, columna]))
    const desde = inicioDe(hoy, periodo, n - 1).getTime(); const desdeAntes = inicioDe(hoy, periodo, n * 2 - 1).getTime()
    let previo = 0
    for (const payment of r.visiblePayments) {
      const fecha = new Date(payment.createdAt)
      if (fecha.getTime() < desde) { if (fecha.getTime() >= desdeAntes) previo += payment.amount; continue }
      const columna = porClave.get(localIso(inicioDe(fecha, periodo)))
      if (columna) columna[tipo.get(payment.invoiceId) === 'cita' ? 'servicios' : 'productos'] += payment.amount
    }
    return { columnas: lista, total: lista.reduce((sum, c) => sum + c.servicios + c.productos, 0), antes: previo }
  }, [data, r, periodo])

  const paso = pasoBonito(Math.max(...columnas.map((c) => c.servicios + c.productos)) / 100)
  const tope = paso * 3
  const alto = (centavos: number) => `${(centavos / 100 / tope) * 100}%`
  const vista = activa !== null ? columnas[activa] : null
  const mover = (event: TeclaReact) => {
    const salto = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!salto) return
    event.preventDefault()
    const nueva = Math.min(columnas.length - 1, Math.max(0, (activa ?? columnas.length - 1) + salto))
    setActiva(nueva); (cols.current?.children[nueva] as HTMLElement | undefined)?.focus()
  }
  const parte = antes > 0 ? Math.round(((total - antes) / antes) * 100) : 0
  return <figure className="hoja grafico">
    <figcaption>
      <div><h2>Cobrado</h2><p><strong>{dinero(total)}</strong> {PERIODOS[periodo].texto}{antes > 0 && <>. {parte === 0 ? 'Igual que' : <><b data-sube={parte > 0}>{Math.abs(parte)}% {parte > 0 ? 'más' : 'menos'}</b> que</>} {PERIODOS[periodo].antes} ({dinero(antes)})</>}.</p></div>
      <Segmentos nombre="Período del gráfico" valor={periodo} alCambiar={(nuevo) => { setPeriodo(nuevo); setActiva(null) }} opciones={[['dias', 'Días'], ['semanas', 'Semanas'], ['meses', 'Meses']]} />
    </figcaption>
    <ul className="g-leyenda"><li data-serie="servicios">Servicios</li><li data-serie="productos">Productos</li></ul>
    <div className="g-lienzo" onPointerLeave={() => setActiva(null)}>
      <div className="g-eje" aria-hidden="true">{[3, 2, 1, 0].map((n) => <span key={n}>{ejeTexto(paso * n, tope)}</span>)}</div>
      <div className="g-cols" ref={cols} role="group" aria-label={`Cobrado ${PERIODOS[periodo].texto}. Usa las flechas para recorrer.`} onKeyDown={mover} data-muchas={columnas.length > 10}>
        {columnas.map((c, i) => <button key={c.clave} type="button" tabIndex={i === (activa ?? columnas.length - 1) ? 0 : -1} data-activa={activa === i}
          onPointerEnter={() => setActiva(i)} onClick={() => setActiva(i)} onFocus={() => setActiva(i)} onBlur={() => setActiva(null)}>
          <span className="g-pila">{c.productos > 0 && <i data-serie="productos" style={{ height: alto(c.productos) }} />}{c.servicios > 0 && <i data-serie="servicios" style={{ height: alto(c.servicios) }} />}</span>
          <span className="g-dia" aria-hidden="true">{c.corto}</span>
          <span className="solo-lector">{`${c.largo}: ${dinero(c.servicios + c.productos)}. Servicios ${dinero(c.servicios)}, productos ${dinero(c.productos)}`}</span>
        </button>)}
      </div>
      {vista && <div className="g-globo" style={{ ['--en' as string]: `${((activa! + .5) / columnas.length) * 100}%` }} aria-hidden="true">
        <strong>{dinero(vista.servicios + vista.productos)}</strong><span>{vista.largo}</span>
        <span data-serie="servicios">{dinero(vista.servicios)} en servicios</span><span data-serie="productos">{dinero(vista.productos)} en productos</span>
      </div>}
    </div>
    <details className="g-tabla"><summary>Ver los números</summary><table><thead><tr><th scope="col">Fecha</th><th scope="col">Servicios</th><th scope="col">Productos</th><th scope="col">Total</th></tr></thead><tbody>{[...columnas].reverse().map((c) => <tr key={c.clave}><th scope="row">{c.largo}</th><td>{dinero(c.servicios)}</td><td>{dinero(c.productos)}</td><td>{dinero(c.servicios + c.productos)}</td></tr>)}</tbody></table></details>
  </figure>
}

/** Título de la pantalla con sus botones principales. */
export function Cabecera({ titulo, detalle, children }: { titulo: string; detalle?: ReactNode; children?: ReactNode }) {
  return <header className="cabecera"><h1>{titulo}</h1>{detalle && <p>{detalle}</p>}{children && <div className="botones">{children}</div>}</header>
}
/** El botón principal de una pantalla. En el teléfono va al lado del título, con su nombre corto. */
export function BotonTitulo({ icono, texto, corto, alTocar, apagado, segundo = false }: { icono: ReactNode; texto: string; corto: string; alTocar: () => void; apagado?: boolean; segundo?: boolean }) {
  return <button type="button" className={`btn ${segundo ? 'btn-2' : 'btn-1'}`} disabled={apagado} onClick={alTocar} aria-label={texto}>{icono}<span className="t-largo">{texto}</span><span className="t-corto">{corto}</span></button>
}
