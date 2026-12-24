// Piezas que comparten la tienda y el panel: capas (cajones, hojas y
// ventanas), confirmaciones, avisos flotantes, cantidad, logo y fotos.
// Sus estilos están en src/styles/base.css.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Check, Minus, Plus, X } from 'lucide-react'
import { BRAND, splitBrand } from '@/lib/brand'
import { ajustarHistorial, capasAbiertas } from './atras'

// ─── Capas ─────────────────────────────────────────────────────────────
// Puede haber varias a la vez (la ficha y, encima, la foto ampliada). Solo la
// de arriba responde a Escape y al tabulador.
let numeroDeCapa = 0
let bloqueos = 0
const bloquear = (mas: 1 | -1) => { bloqueos = Math.max(0, bloqueos + mas); document.documentElement.classList.toggle('capa-abierta', bloqueos > 0) }

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

function mantenerFoco(event: KeyboardEvent, panel: HTMLElement | null) {
  if (!panel) return
  const items = Array.from(panel.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((item) => item.offsetParent !== null)
  if (!items.length) { event.preventDefault(); panel.focus(); return }
  const primero = items[0]; const ultimo = items[items.length - 1]
  const activo = document.activeElement as HTMLElement | null
  if (!activo || !panel.contains(activo)) { event.preventDefault(); primero.focus(); return }
  if (event.shiftKey && (activo === primero || activo === panel)) { event.preventDefault(); ultimo.focus() }
  else if (!event.shiftKey && activo === ultimo) { event.preventDefault(); primero.focus() }
}

type CapaProps = {
  abierta: boolean
  alCerrar: () => void
  /** derecha/izquierda = cajón. hoja = sube desde abajo en el teléfono y ventana centrada en pantallas grandes. */
  lado?: 'derecha' | 'izquierda' | 'hoja'
  /** Nombre que leen los lectores de pantalla. */
  nombre: string
  /** Ancho de la ventana en pantallas grandes (solo lado="hoja"). */
  ancho?: number
  /** En el teléfono ocupa toda la pantalla (fichas y formularios largos). */
  llena?: boolean
  /** false = no se cierra con Escape ni tocando fuera (mientras se guarda algo). */
  sePuedeCerrar?: boolean
  className?: string
  children: ReactNode
}

export function Capa({ abierta, alCerrar, lado = 'hoja', nombre, ancho, llena = false, sePuedeCerrar = true, className = '', children }: CapaProps) {
  const [montada, setMontada] = useState(false)
  const [visible, setVisible] = useState(false)
  const [orden, setOrden] = useState(0)
  const capaRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const cerrar = useRef(alCerrar); cerrar.current = alCerrar
  const libre = useRef(sePuedeCerrar); libre.current = sePuedeCerrar

  useEffect(() => {
    if (abierta) { setMontada(true); const t = setTimeout(() => setVisible(true), 20); return () => clearTimeout(t) }
    setVisible(false)
    const t = setTimeout(() => setMontada(false), 240)
    return () => clearTimeout(t)
  }, [abierta])

  useEffect(() => {
    if (!abierta) return
    const id = ++numeroDeCapa
    capasAbiertas.push({ id, atras: () => { if (libre.current) cerrar.current() } })
    setOrden(capasAbiertas.length)
    ajustarHistorial()
    const antes = document.activeElement as HTMLElement | null
    bloquear(1)
    const foco = setTimeout(() => { const panel = panelRef.current; if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true }) }, 40)
    const alTeclear = (event: KeyboardEvent) => {
      if (capasAbiertas[capasAbiertas.length - 1]?.id !== id) return
      if (event.key === 'Escape' && libre.current) { event.stopPropagation(); cerrar.current() }
      if (event.key === 'Tab') mantenerFoco(event, panelRef.current)
    }
    document.addEventListener('keydown', alTeclear)
    return () => {
      clearTimeout(foco)
      document.removeEventListener('keydown', alTeclear)
      const en = capasAbiertas.findIndex((capa) => capa.id === id)
      if (en >= 0) capasAbiertas.splice(en, 1)
      ajustarHistorial()
      bloquear(-1)
      if (antes && document.contains(antes)) antes.focus({ preventScroll: true })
    }
  }, [abierta])

  // Teclado del teléfono: la ventana se encoge hasta donde empieza el teclado
  // (el botón de abajo queda a la vista) y el campo activo se coloca en lo libre.
  useEffect(() => {
    const vista = window.visualViewport
    if (!abierta || !vista) return
    const acomodar = () => {
      const tapado = vista.scale > 1.05 ? 0 : Math.max(0, Math.round(window.innerHeight - vista.height - vista.offsetTop))
      capaRef.current?.style.setProperty('--teclado', `${tapado > 80 ? tapado : 0}px`)
      const campo = document.activeElement
      if (tapado > 80 && campo instanceof HTMLElement && panelRef.current?.contains(campo) && campo.matches('input, textarea, select')) campo.scrollIntoView({ block: 'center' })
    }
    vista.addEventListener('resize', acomodar)
    return () => vista.removeEventListener('resize', acomodar)
  }, [abierta])

  if (!montada || typeof document === 'undefined') return null
  return createPortal(
    <div ref={capaRef} className={`capa capa-${lado} ${llena ? 'capa-llena' : ''} ${className}`} data-estado={visible ? 'abierta' : 'cerrada'} style={{ zIndex: 200 + orden * 10, ...(ancho ? { ['--ancho' as string]: `${ancho}px` } : {}) } as CSSProperties}>
      <div className="capa-fondo" onClick={() => { if (sePuedeCerrar) alCerrar() }} />
      <div ref={panelRef} className="capa-panel" role="dialog" aria-modal="true" aria-label={nombre} tabIndex={-1}>{children}</div>
    </div>,
    document.body,
  )
}

export function CapaCabeza({ titulo, detalle, alCerrar, children }: { titulo: ReactNode; detalle?: ReactNode; alCerrar?: () => void; children?: ReactNode }) {
  return <div className="capa-cabeza">
    <div><h2>{titulo}</h2>{detalle && <p>{detalle}</p>}</div>
    {children}
    {alCerrar && <button type="button" className="btn-icono" onClick={alCerrar} aria-label="Cerrar"><X size={22} aria-hidden="true" /></button>}
  </div>
}

// ─── Confirmaciones (en vez de window.confirm) ─────────────────────────
export type Pregunta = { titulo: string; texto?: string; si?: string; no?: string; peligro?: boolean }
const ConfirmarContexto = createContext<(pregunta: Pregunta) => Promise<boolean>>(async () => false)

export function ConfirmarProvider({ children }: { children: ReactNode }) {
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const [abierta, setAbierta] = useState(false)
  const responder = useRef<((ok: boolean) => void) | null>(null)
  const confirmar = useCallback((nueva: Pregunta) => new Promise<boolean>((resolve) => {
    responder.current?.(false)
    responder.current = resolve
    setPregunta(nueva); setAbierta(true)
  }), [])
  const terminar = (ok: boolean) => { setAbierta(false); responder.current?.(ok); responder.current = null }
  return <ConfirmarContexto.Provider value={confirmar}>
    {children}
    <Capa abierta={abierta} alCerrar={() => terminar(false)} nombre={pregunta?.titulo ?? 'Confirmar'} ancho={440}>
      {pregunta && <>
        <div className="pregunta"><h2>{pregunta.titulo}</h2>{pregunta.texto && <p>{pregunta.texto}</p>}</div>
        <div className="pregunta-acciones">
          <button type="button" className={`btn ${pregunta.peligro ? 'btn-peligro' : 'btn-1'}`} onClick={() => terminar(true)}>{pregunta.si ?? 'Sí, continuar'}</button>
          <button type="button" className="btn btn-2" onClick={() => terminar(false)}>{pregunta.no ?? 'Cancelar'}</button>
        </div>
      </>}
    </Capa>
  </ConfirmarContexto.Provider>
}
export const useConfirmar = () => useContext(ConfirmarContexto)

// ─── Avisos flotantes ──────────────────────────────────────────────────
export type Aviso = { titulo: string; texto?: string; imagen?: string; tono?: 'bien' | 'peligro'; accion?: string; alTocar?: () => void; dura?: number }
const AvisoContexto = createContext<{ avisar: (aviso: Aviso) => void; quitar: () => void }>({ avisar: () => {}, quitar: () => {} })

export function AvisoProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<(Aviso & { id: number; sale: boolean }) | null>(null)
  const relojes = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const limpiar = () => { relojes.current.forEach(clearTimeout); relojes.current = [] }
  const quitar = useCallback(() => {
    limpiar()
    setAviso((actual) => (actual ? { ...actual, sale: true } : actual))
    relojes.current.push(setTimeout(() => setAviso(null), 190))
  }, [])
  const avisar = useCallback((nuevo: Aviso) => {
    limpiar()
    setAviso({ ...nuevo, id: Date.now(), sale: false })
    relojes.current.push(setTimeout(quitar, nuevo.dura ?? (nuevo.tono === 'peligro' ? 6500 : 3600)))
  }, [quitar])
  useEffect(() => limpiar, [])
  const api = useMemo(() => ({ avisar, quitar }), [avisar, quitar])
  return <AvisoContexto.Provider value={api}>
    {children}
    <div className="aviso-zona" role="status" aria-live="polite" aria-atomic="true">
      {aviso && <div className="aviso oscuro" key={aviso.id} data-tono={aviso.tono ?? 'bien'} data-sale={aviso.sale}>
        {aviso.imagen ? <img src={aviso.imagen} alt="" width={46} height={46} onError={fotoDeRespaldo} /> : aviso.tono === 'peligro' ? <AlertTriangle size={20} aria-hidden="true" /> : <Check size={20} aria-hidden="true" />}
        <div><strong>{aviso.titulo}</strong>{aviso.texto && <span style={aviso.tono === 'peligro' ? { whiteSpace: 'normal', color: '#ffe4db' } : undefined}>{aviso.texto}</span>}</div>
        {aviso.accion && <button type="button" onClick={() => { aviso.alTocar?.(); quitar() }}>{aviso.accion}</button>}
      </div>}
    </div>
  </AvisoContexto.Provider>
}
export const useAviso = () => useContext(AvisoContexto)

// ─── Cantidad ──────────────────────────────────────────────────────────
/** Botones − y + y un número que también se puede escribir. Nunca baja de 1
 * ni pasa de lo que hay en existencia. */
export function Cantidad({ valor, max, alCambiar, nombre = 'Cantidad' }: { valor: number; max: number; alCambiar: (nuevo: number) => void; nombre?: string }) {
  const [borrador, setBorrador] = useState<string | null>(null)
  const tope = Math.max(1, max)
  return <div className="cantidad">
    <button type="button" onClick={() => alCambiar(Math.max(1, valor - 1))} disabled={valor <= 1} aria-label="Quitar uno"><Minus size={16} aria-hidden="true" /></button>
    <input type="number" inputMode="numeric" pattern="[0-9]*" min={1} max={tope} aria-label={nombre} value={borrador ?? String(valor)}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        const nuevo = Math.floor(Number(event.target.value))
        setBorrador(Number.isFinite(nuevo) && nuevo > tope ? String(tope) : event.target.value)
        if (Number.isFinite(nuevo) && nuevo >= 1) alCambiar(Math.min(nuevo, tope))
      }}
      onBlur={() => setBorrador(null)} />
    <button type="button" onClick={() => alCambiar(Math.min(tope, valor + 1))} disabled={max <= 0 || valor >= max} aria-label="Agregar uno"><Plus size={16} aria-hidden="true" /></button>
  </div>
}

// ─── Logo, fotos e íconos ──────────────────────────────────────────────
/** Logo de letras: la primera palabra en trazo cursivo y el resto debajo. */
export function Marca({ nombre, className = '' }: { nombre?: string; className?: string }) {
  const { main, sub } = splitBrand(nombre || BRAND.name)
  return <span className={`marca ${className}`} translate="no"><span className="marca-1">{main}</span>{sub && <> <span className="marca-2">{sub}</span></>}</span>
}

export const RESPALDO = '/sin-foto.svg'
/** Si una foto no carga (enlace roto), muestra la de respaldo. */
export const fotoDeRespaldo = (event: SyntheticEvent<HTMLImageElement>) => { const img = event.currentTarget; if (!img.src.endsWith(RESPALDO)) { img.removeAttribute('srcset'); img.src = RESPALDO } }

/** Las fotos de ejemplo (public/catalogo) tienen versiones livianas en webp.
 * Las que sube la dueña se sirven tal cual: el panel ya las comprime. */
const versiones = (url: string) => {
  const nombre = /^\/catalogo\/([\w-]+)\.jpg$/.exec(url)?.[1]
  if (!nombre) return undefined
  const portada = nombre.startsWith('portada')
  return `/catalogo/w480/${nombre}.webp ${portada ? 720 : 480}w, /catalogo/w900/${nombre}.webp ${portada ? 1200 : 900}w`
}
export function Foto({ src, alt, sizes = '50vw', urgente = false, className }: { src?: string; alt: string; sizes?: string; urgente?: boolean; className?: string }) {
  const url = src || RESPALDO
  return <img className={className} src={url} srcSet={versiones(url)} sizes={versiones(url) ? sizes : undefined} alt={alt} width={900} height={900} loading={urgente ? 'eager' : 'lazy'} fetchPriority={urgente ? 'high' : undefined} decoding="async" draggable={false} onError={fotoDeRespaldo} />
}

export const WhatsApp = ({ size = 20 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.85.5 3.58 1.4 5.07L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm0 18.06a8.1 8.1 0 0 1-4.14-1.13l-.3-.18-3.12.82.83-3.04-.2-.31a8.1 8.1 0 0 1-1.25-4.31c0-4.5 3.66-8.16 8.18-8.16 4.5 0 8.16 3.66 8.16 8.16 0 4.51-3.66 8.15-8.16 8.15Zm4.48-6.13c-.24-.12-1.45-.72-1.68-.8-.22-.08-.39-.12-.56.12-.16.24-.63.8-.78.96-.14.16-.29.18-.53.06-.24-.12-1.03-.38-1.96-1.21-.72-.65-1.21-1.45-1.36-1.69-.14-.24-.02-.37.11-.49.11-.11.24-.29.36-.43.12-.14.16-.24.24-.4.08-.16.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.42h-.48c-.16 0-.42.06-.65.31-.22.24-.85.83-.85 2.03s.87 2.36 1 2.52c.12.16 1.71 2.62 4.15 3.67.58.25 1.03.4 1.39.51.58.19 1.11.16 1.53.1.47-.07 1.45-.59 1.65-1.16.2-.57.2-1.05.14-1.15-.06-.1-.22-.16-.46-.29Z" /></svg>

/** Los dos íconos propios: la ceja y las pestañas (servicios) y el frasco en la repisa (productos). */
export const IconoServicio = ({ size = 22 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5C8 4.6 15 4.4 20.5 7.6M4 13c4 4.6 12 4.6 16 0M6 15.2l-1.6 2.2M10 16.5l-.6 2.8M14 16.5l.6 2.8M18 15.2l1.6 2.2" /></svg>
export const IconoProducto = ({ size = 22 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 20.5h19M6 20.5v-8.2c0-1 .8-1.8 1.8-1.8h8.4c1 0 1.8.8 1.8 1.8v8.2M7.5 10.5V7h9v3.5M9 15.5h6" /></svg>

export const Girando = ({ texto }: { texto?: string }) => <><span className="gira" aria-hidden="true" />{texto}</>
