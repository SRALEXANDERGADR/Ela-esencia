// Fotos de un artículo: el carrusel que se desliza con el dedo (tarjetas y
// ficha) y la foto ampliada, donde se puede acercar y mover.
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { Capa, Foto } from '../ui'

const moverA = (pista: HTMLElement | null, indice: number, suave = true) => pista?.scrollTo({ left: indice * pista.clientWidth, behavior: suave && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' as ScrollBehavior })

export function Carrusel({ fotos, nombre, sizes, flechas = false, urgente = false, alTocar, inicio, alCambiar }: { fotos: string[]; nombre: string; sizes: string; flechas?: boolean; urgente?: boolean; alTocar?: () => void; inicio?: number; alCambiar?: (indice: number) => void }) {
  const pista = useRef<HTMLDivElement>(null)
  const [indice, setIndice] = useState(inicio ?? 0)
  // La ficha pide otra foto desde las miniaturas.
  useEffect(() => { if (inicio !== undefined && inicio !== indice) { setIndice(inicio); moverA(pista.current, inicio) } }, [inicio]) // eslint-disable-line react-hooks/exhaustive-deps
  const alDeslizar = () => { const p = pista.current; if (!p?.clientWidth) return; const nuevo = Math.round(p.scrollLeft / p.clientWidth); if (nuevo !== indice) { setIndice(nuevo); alCambiar?.(nuevo) } }
  const ir = (paso: number) => (event: MouseEvent) => { event.stopPropagation(); moverA(pista.current, Math.min(fotos.length - 1, Math.max(0, indice + paso))) }
  return <div className="carrusel">
    <div className="carrusel-pista" ref={pista} {...(fotos.length > 1 ? { tabIndex: 0, role: 'group', 'aria-label': `${fotos.length} fotos de ${nombre}. Muévete con las flechas.` } : {})} onScroll={fotos.length > 1 ? alDeslizar : undefined} onClick={alTocar}>
      {fotos.map((url, i) => <div className="carrusel-foto" key={`${url}-${i}`}><Foto src={url} alt={i === 0 ? nombre : `${nombre}, foto ${i + 1}`} sizes={sizes} urgente={urgente && i === 0} /></div>)}
    </div>
    {fotos.length > 1 && <div className="carrusel-puntos" aria-hidden="true">{fotos.map((_, i) => <i key={i} className={i === indice ? 'on' : ''} />)}</div>}
    {flechas && fotos.length > 1 && <>
      <button type="button" className="carrusel-flecha antes" onClick={ir(-1)} disabled={indice === 0} aria-label="Foto anterior"><ChevronLeft size={22} aria-hidden="true" /></button>
      <button type="button" className="carrusel-flecha despues" onClick={ir(1)} disabled={indice === fotos.length - 1} aria-label="Foto siguiente"><ChevronRight size={22} aria-hidden="true" /></button>
    </>}
  </div>
}

/** Una foto a pantalla completa: un toque la acerca donde tocaste y con el
 * dedo (o el ratón) se mueve. También acepta el gesto de pellizcar. */
function FotoGrande({ url, nombre, cerca, alAlternar }: { url: string; nombre: string; cerca: boolean; alAlternar: (punto?: { x: number; y: number }) => void }) {
  const marco = useRef<HTMLDivElement>(null)
  const punto = useRef({ x: .5, y: .5 })
  useEffect(() => {
    const m = marco.current
    if (!m || !cerca) return
    m.scrollTo({ left: punto.current.x * m.scrollWidth - m.clientWidth / 2, top: punto.current.y * m.scrollHeight - m.clientHeight / 2 })
  }, [cerca])
  return <div className="grande-marco" ref={marco} data-cerca={cerca}>
    <button type="button" aria-label={cerca ? 'Alejar la foto' : 'Acercar la foto'} onClick={(event) => {
      const caja = event.currentTarget.getBoundingClientRect()
      if (event.detail) punto.current = { x: (event.clientX - caja.left) / caja.width, y: (event.clientY - caja.top) / caja.height }
      alAlternar()
    }}><Foto src={url} alt={nombre} sizes="100vw" /></button>
  </div>
}

export function FotoAmpliada({ fotos, nombre, indice, alCerrar }: { fotos: string[]; nombre: string; indice: number | null; alCerrar: () => void }) {
  const pista = useRef<HTMLDivElement>(null)
  const [actual, setActual] = useState(0)
  const [cerca, setCerca] = useState(false)
  useEffect(() => {
    if (indice === null) return
    setActual(indice); setCerca(false)
    const t = setTimeout(() => moverA(pista.current, indice, false), 30)
    return () => clearTimeout(t)
  }, [indice])
  const ir = (paso: number) => { setCerca(false); moverA(pista.current, Math.min(fotos.length - 1, Math.max(0, actual + paso))) }
  useEffect(() => {
    if (indice === null) return
    const teclas = (event: KeyboardEvent) => { if (event.key === 'ArrowRight') ir(1); if (event.key === 'ArrowLeft') ir(-1) }
    document.addEventListener('keydown', teclas)
    return () => document.removeEventListener('keydown', teclas)
  })
  return <Capa abierta={indice !== null} alCerrar={alCerrar} nombre={`Fotos de ${nombre}`} className="grande oscuro">
    <div className="grande-arriba">
      <p>{fotos.length > 1 ? `Foto ${actual + 1} de ${fotos.length}` : nombre}</p>
      <button type="button" className="btn-icono" onClick={() => setCerca(!cerca)} aria-label={cerca ? 'Alejar' : 'Acercar'}>{cerca ? <ZoomOut size={22} aria-hidden="true" /> : <ZoomIn size={22} aria-hidden="true" />}</button>
      <button type="button" className="btn-icono" onClick={alCerrar} aria-label="Cerrar la foto"><X size={24} aria-hidden="true" /></button>
    </div>
    <div className="grande-pista" ref={pista} data-cerca={cerca} onScroll={() => { const p = pista.current; if (p?.clientWidth) { const n = Math.round(p.scrollLeft / p.clientWidth); if (n !== actual) setActual(n) } }}>
      {fotos.map((url, i) => <FotoGrande key={`${url}-${i}`} url={url} nombre={nombre} cerca={cerca && i === actual} alAlternar={() => setCerca(!cerca)} />)}
    </div>
    {fotos.length > 1 && <>
      <button type="button" className="carrusel-flecha antes" onClick={() => ir(-1)} disabled={actual === 0} aria-label="Foto anterior"><ChevronLeft size={24} aria-hidden="true" /></button>
      <button type="button" className="carrusel-flecha despues" onClick={() => ir(1)} disabled={actual === fotos.length - 1} aria-label="Foto siguiente"><ChevronRight size={24} aria-hidden="true" /></button>
    </>}
  </Capa>
}
