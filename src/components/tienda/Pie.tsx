// El final de la página: por qué elegirnos, preguntas frecuentes, contacto y
// pie. Las respuestas salen de las políticas y de cómo funciona la web según
// su plan: aquí no se promete nada que no estuviera ya escrito.
import { Link } from '@tanstack/react-router'
import { Clock, Instagram, MapPin, Music2, Wallet } from 'lucide-react'
import { Foto, Marca, WhatsApp } from '../ui'
import { Rama } from './Portada'
import { sinPartir, telefonoBonito, usuario } from './util'

export function PorQue({ textos, marca, foto }: { textos: Record<string, string>; marca: string; foto?: string }) {
  return <section className="porque" id="beneficios">
    <div className="porque-foto"><Foto src={foto} alt="" sizes="(min-width: 900px) 420px, 100vw" /></div>
    <div className="porque-texto">
      <h2>{textos.benefitsTitle}</h2>
      <dl>{[1, 2, 3].filter((n) => textos[`benefit${n}Title`]).map((n) => <div key={n}><dt>{textos[`benefit${n}Title`]}</dt><dd>{textos[`benefit${n}Text`]}</dd></div>)}</dl>
      <div className="historia" id="historia">
        <h3>{textos.storyTitle}</h3>
        {String(textos.storyText || '').split(/\n\s*\n/).map((parrafo) => <p key={parrafo}>{parrafo}</p>)}
      </div>
    </div>
    <span className="solo-lector">{marca}</span>
  </section>
}

export function Preguntas({ citas, carrito, historial, retoque, pagos, textos }: { citas: boolean; carrito: boolean; historial: boolean; retoque: boolean; pagos: string[]; textos: Record<string, string> }) {
  const lista: Array<[string, string]> = [
    ['¿Cómo agendo una cita?', citas ? 'Elige el servicio, toca «Agendar cita» y escoge el día y la hora que prefieres. Recibes un número de cita y te escribimos por WhatsApp para confirmar el horario.' : 'Elige el servicio y toca «Agendar». Se abre WhatsApp con el mensaje listo y ahí acordamos el día y la hora.'],
    ['¿Cómo pido un producto?', carrito ? 'Agrégalo a tu bolsa, deja tus datos y envía el pedido. No se paga en la web: coordinamos contigo por WhatsApp el pago y la entrega.' : 'Toca «Pedir» en el producto. Se abre WhatsApp con el mensaje listo y ahí coordinamos el pago y la entrega.'],
  ]
  if (pagos.length) lista.push(['¿Cómo puedo pagar?', `Aceptamos ${pagos.join(', ').toLowerCase()}. El pago se coordina por WhatsApp y, cuando aplique, puedes abonar una parte.`])
  lista.push(['¿Puedo cambiar o cancelar mi cita?', `Sí. Avísanos con al menos 24 horas de anticipación.${historial ? ' Si todavía no está confirmada, también puedes cambiar la fecha o cancelarla tú misma en «Mis citas y pedidos», desde el teléfono con el que la agendaste.' : ''}`])
  if (retoque && textos.guaranteeTerms) lista.push(['¿Cómo funciona el retoque gratis?', textos.guaranteeTerms])
  lista.push(['¿Aceptan cambios y devoluciones?', 'Sí, dentro de los 7 días posteriores a la entrega, si el producto está sin abrir y en su empaque original. Si te llega dañado, escríbenos con fotos.'])
  return <section className="preguntas" id="preguntas">
    <div className="preguntas-titulo"><h2>Preguntas frecuentes</h2><p>Lee también las <Link className="enlace" to="/politicas">políticas</Link> y los <Link className="enlace" to="/terminos">términos y condiciones</Link>.</p></div>
    <div>{lista.map(([pregunta, respuesta]) => <details key={pregunta} name="preguntas"><summary>{pregunta}</summary><p>{respuesta}</p></details>)}</div>
  </section>
}

export function Contacto({ textos, whatsapp, enlaceWa, marca, pagos }: { textos: Record<string, string>; whatsapp: string; enlaceWa: (texto: string) => string; marca: string; pagos: string[] }) {
  const instagram = usuario(textos.instagram); const tiktok = usuario(textos.tiktok)
  return <section className="contacto sobre-cacao" id="contacto" aria-label="Contacto">
    <Rama />
    <div className="contacto-arriba">
      <h2>{textos.navContact || 'Contacto'}</h2>
      {whatsapp && <><a className="btn btn-wa" href={enlaceWa(`Hola ${marca}, quiero información.`)} target="_blank" rel="noreferrer"><WhatsApp />Escríbenos por WhatsApp</a>
        <p className="cifra">{telefonoBonito(textos.whatsapp)}</p></>}
    </div>
    <ul>
      {textos.schedule && <li><Clock size={20} aria-hidden="true" /><div><h3>Horario</h3><p>{sinPartir(textos.schedule)}</p></div></li>}
      {textos.location && <li><MapPin size={20} aria-hidden="true" /><div><h3>Ubicación</h3><p>{textos.location}</p><a className="enlace-claro" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textos.location)}`} target="_blank" rel="noreferrer">Ver en el mapa</a></div></li>}
      {pagos.length > 0 && <li><Wallet size={20} aria-hidden="true" /><div><h3>Métodos de pago</h3><p>{pagos.join(', ')}</p></div></li>}
      {(instagram || tiktok) && <li><Instagram size={20} aria-hidden="true" /><div><h3>Síguenos</h3>
        {instagram && <a className="enlace-claro" href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer"><Instagram size={16} aria-hidden="true" /><span className="solo-lector">Instagram</span>@{instagram}</a>}
        {tiktok && <a className="enlace-claro" href={`https://www.tiktok.com/@${tiktok}`} target="_blank" rel="noreferrer"><Music2 size={16} aria-hidden="true" /><span className="solo-lector">TikTok</span>@{tiktok}</a>}
      </div></li>}
    </ul>
  </section>
}

/** Crédito oficial de GADR Net: mismos textos, letras y colores en todas sus webs. */
export function Credito() {
  return <a className="gadr-credit" href="https://gadrnet.com" target="_blank" rel="noopener noreferrer">
    <span className="gadr-credit-text">Diseño y desarrollo de la tienda: GADR Net | gadrnet.com</span>
    <span className="gadr-mark" aria-hidden="true"><span className="gadr-mark-icon">&lt;/&gt;<i /></span><span className="gadr-mark-word">GADR<small>Net</small></span></span>
  </a>
}

export function Pie({ textos, marca }: { textos: Record<string, string>; marca: string }) {
  return <footer className="pie sobre-cacao">
    <Marca nombre={marca} />
    <p className="pie-texto">{textos.footerText}</p>
    <p className="pie-legal"><span>© {new Date().getFullYear()} {marca}</span><Link to="/politicas">Políticas</Link><Link to="/terminos">Términos y condiciones</Link></p>
    <Credito />
  </footer>
}
