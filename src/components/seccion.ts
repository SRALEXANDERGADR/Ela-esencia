import { useCallback, useEffect, useRef, useState } from 'react'

const menosMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cuál de estas partes se está leyendo, para marcarla en su índice. Sirve en
 * la página y dentro de un formulario. `fijar` marca la que se acaba de tocar. */
export function useSeccionActual(ids: string[], margen = 150) {
  const [actual, setActual] = useState(ids[0] ?? '')
  const quieto = useRef(0)
  const clave = ids.join(' ')
  useEffect(() => {
    const lista = clave.split(' ')
    let cuadro = 0
    const mirar = () => {
      cuadro = 0
      if (Date.now() < quieto.current) return
      const partes = lista.map((id) => document.getElementById(id)).filter((parte) => parte !== null)
      if (!partes.length) return
      const caja = partes[0].closest('.capa-cuerpo')
      const alFinal = caja ? caja.scrollHeight > caja.clientHeight + 4 && caja.scrollTop + caja.clientHeight >= caja.scrollHeight - 4 : false
      const linea = (caja?.getBoundingClientRect().top ?? 0) + margen
      const pasadas = partes.filter((parte) => parte.getBoundingClientRect().top <= linea)
      setActual((alFinal ? partes[partes.length - 1] : pasadas[pasadas.length - 1] ?? partes[0]).id)
    }
    const alMover = () => { cuadro ||= requestAnimationFrame(mirar) }
    mirar()
    document.addEventListener('scroll', alMover, { capture: true, passive: true })
    return () => { document.removeEventListener('scroll', alMover, { capture: true }); cancelAnimationFrame(cuadro) }
  }, [clave, margen])
  const fijar = useCallback((id: string) => { quieto.current = Date.now() + 900; setActual(id) }, [])
  return { actual, fijar }
}

/** En el teléfono el índice es una fila que se desliza: deja a la vista la parte marcada. */
export function useIndiceALaVista<Caja extends HTMLElement>(actual: string) {
  const indice = useRef<Caja>(null)
  useEffect(() => {
    const marcada = indice.current?.querySelector<HTMLElement>('[aria-current]')
    if (marcada && indice.current && indice.current.scrollWidth > indice.current.clientWidth) indice.current.scrollTo({ left: marcada.offsetLeft - indice.current.offsetLeft - 60, behavior: menosMovimiento() ? 'instant' : 'smooth' })
  }, [actual])
  return indice
}
