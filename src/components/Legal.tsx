// Plantilla de las páginas de políticas y términos. El índice va al lado en la
// computadora y arriba, en una fila que se desliza, en el teléfono; siempre
// marca la parte que se está leyendo.
import { Children, isValidElement } from 'react'
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Marca } from './ui'
import { useIndiceALaVista, useSeccionActual } from './seccion'

const ancla = (titulo: string) => titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')

export function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <article id={ancla(titulo)}><h2>{titulo}</h2><p>{children}</p></article>
}

export function Legal({ titulo, fecha, children }: { titulo: string; fecha: string; children: ReactNode }) {
  const titulos = Children.toArray(children).flatMap((hijo) => (isValidElement<{ titulo?: string }>(hijo) && hijo.props.titulo ? [hijo.props.titulo] : []))
  const { actual, fijar } = useSeccionActual(titulos.map(ancla))
  const indice = useIndiceALaVista<HTMLElement>(actual)
  return <main className="legal">
    <div className="legal-arriba"><Link to="/" className="enlace enlace-alto"><ArrowLeft size={18} aria-hidden="true" />Volver a la tienda</Link><Marca /></div>
    <h1>{titulo}</h1>
    <p>Última actualización: {fecha}</p>
    <div className="legal-cuerpo">
      <nav className="legal-indice" aria-label="En esta página" ref={indice}>{titulos.map((t) => <a key={t} href={`#${ancla(t)}`} aria-current={actual === ancla(t) ? 'true' : undefined} onClick={() => fijar(ancla(t))}>{t}</a>)}</nav>
      <div>{children}</div>
    </div>
  </main>
}
