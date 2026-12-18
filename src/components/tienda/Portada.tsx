// La portada: el título y la «arcada» del tocador. El arco grande lleva la
// foto de portada; los dos de los lados son las puertas de la web, con la foto
// de un servicio y la de un producto de verdad.
import { Foto } from '../ui'
import type { Articulo } from './util'

const HOJAS = [[760, 58, -35, 1.15], [690, 55, 40, 1.05], [610, 60, -42, 1], [530, 53, 38, .95], [450, 52, -36, .9], [370, 50, 42, .85], [290, 46, -34, .78], [210, 50, 40, .7], [130, 55, -30, .6], [60, 47, 36, .5]]
/** La ramita dorada de la marca, una sola vez. Se dibuja al abrir la página. */
export function Rama({ className = '' }: { className?: string }) {
  return <svg className={`rama ${className}`} viewBox="0 0 120 820" fill="none" aria-hidden="true">
    <path className="rama-tallo" pathLength={1} d="M60 800C54 650 66 520 52 380C40 260 58 140 46 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    {HOJAS.map(([y, x, giro, talla], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${giro}) scale(${talla * 1.75})`}><path className="rama-hoja" style={{ animationDelay: `${.25 + i * .08}s` }} d="M0 0C11 -5 19 -19 9 -36C0 -44 -8 -30 -6 -14C-5 -6 -3 -1 0 0Z" fill="currentColor" /></g>)}
  </svg>
}

export function Portada({ textos, marca, servicio, producto }: { textos: Record<string, string>; marca: string; servicio?: Articulo; producto?: Articulo }) {
  const puerta = (destino: string, nombre: string, articulo?: Articulo) => articulo && <a className="arco arco-lado" href={destino}>
    <span className="arco-foto"><Foto src={articulo.image} alt="" sizes="(min-width: 900px) 200px, 28vw" urgente /></span>
    <span className="arco-nombre">{nombre}</span>
  </a>
  return <section className="portada" id="inicio">
    <div className="portada-texto">
      {textos.eyebrow && <p className="portada-lema">{textos.eyebrow}</p>}
      <h1>{textos.heroTitle}</h1>
      <p className="portada-detalle">{textos.heroDescription}</p>
      <a className="btn btn-1" href="#servicios">{textos.heroCta}</a>
    </div>
    <div className="arcada">
      {puerta('#servicios', textos.navServices, servicio)}
      <div className="arco arco-centro"><Rama /><span className="arco-foto"><Foto src={textos.heroImage} alt={`${marca}: belleza y cuidado`} sizes="(min-width: 900px) 420px, 50vw" urgente /></span></div>
      {puerta('#catalogo', textos.navCatalog, producto)}
    </div>
  </section>
}
