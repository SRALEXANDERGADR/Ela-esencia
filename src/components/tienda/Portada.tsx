// La portada dice qué se hace, desde cuánto, cuándo y dónde. La foto grande va
// en el único arco de la web y, a su lado, un producto de verdad en la repisa.
import { CalendarHeart, Clock, MapPin } from 'lucide-react'
import { Foto, WhatsApp } from '../ui'
import { Precio } from './Tarjetas'
import { dinero, sinPartir, type Articulo } from './util'

const HOJAS = [[760, 58, -35, 1.15], [690, 55, 40, 1.05], [610, 60, -42, 1], [530, 53, 38, .95], [450, 52, -36, .9], [370, 50, 42, .85], [290, 46, -34, .78], [210, 50, 40, .7], [130, 55, -30, .6], [60, 47, 36, .5]]
/** La ramita dorada de la marca. Se dibuja al abrir la página. */
export function Rama({ className = '' }: { className?: string }) {
  return <svg className={`rama ${className}`} viewBox="0 0 120 820" fill="none" aria-hidden="true">
    <path className="rama-tallo" pathLength={1} d="M60 800C54 650 66 520 52 380C40 260 58 140 46 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    {HOJAS.map(([y, x, giro, talla], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${giro}) scale(${talla * 1.75})`}><path className="rama-hoja" style={{ animationDelay: `${.25 + i * .08}s` }} d="M0 0C11 -5 19 -19 9 -36C0 -44 -8 -30 -6 -14C-5 -6 -3 -1 0 0Z" fill="currentColor" /></g>)}
  </svg>
}

export function Portada({ textos, marca, servicios, productos, enlace, alVer }: { textos: Record<string, string>; marca: string; servicios: Articulo[]; productos: Articulo[]; enlace: string; alVer: (a: Articulo) => void }) {
  const precios = servicios.map((s) => s.price).filter((n) => n > 0)
  const producto = productos.find((p) => p.featured && p.stock > 0 && p.price > 0 && p.image) ?? productos.find((p) => p.image)
  return <section className="portada sobre-caoba" id="inicio">
    <div className="portada-in">
      <div className="portada-texto">
        {textos.eyebrow && <p className="portada-lema">{textos.eyebrow}</p>}
        <h1>{textos.heroTitle}</h1>
        <p className="portada-detalle">{textos.heroDescription}</p>
        <div className="portada-acciones">
          <a className="btn btn-claro" href="#servicios">{textos.heroCta}</a>
          {enlace && <a className="btn btn-borde" href={enlace} target="_blank" rel="noreferrer"><WhatsApp size={19} />Preguntar</a>}
        </div>
        <ul className="portada-datos">
          {precios.length > 0 && <li><CalendarHeart size={19} aria-hidden="true" /><span>{textos.navServices} desde <b className="cifra">{dinero(Math.min(...precios))}</b></span></li>}
          {textos.schedule && <li><Clock size={19} aria-hidden="true" /><span>{sinPartir(textos.schedule)}</span></li>}
          {textos.location && <li><MapPin size={19} aria-hidden="true" /><span>{textos.location}</span></li>}
        </ul>
      </div>
      <div className="tocador">
        <div className="arco"><Rama /><span className="arco-foto"><Foto src={textos.heroImage} alt={`Cita en ${marca}`} sizes="(min-width: 900px) 420px, 60vw" urgente /></span></div>
        {producto && <button type="button" className="tocador-producto" onClick={() => alVer(producto)}>
          <Foto src={producto.image} alt="" sizes="(min-width: 900px) 240px, 36vw" urgente />
          <span><b>{producto.name}</b><Precio articulo={producto} /></span>
        </button>}
      </div>
    </div>
  </section>
}
