// Las dos tarjetas de la tienda. Un servicio va en un arco y se agenda; un
// producto va sobre la repisa y se compra.
import { memo } from 'react'
import { Check, Plus, Send } from 'lucide-react'
import { WhatsApp } from '../ui'
import { Carrusel } from './Galeria'
import { diasTexto, dinero, duracion, enRebaja, fotosDe, textoPrecio, type Articulo } from './util'

export type Permisos = { carrito: boolean; citas: boolean; existencia: boolean; amiga: boolean; retoque: boolean }

export function Precio({ articulo }: { articulo: Articulo }) {
  return <p className={`precio ${articulo.price > 0 ? '' : 'precio-consultar'}`}>
    {enRebaja(articulo) && <s><span className="solo-lector">Antes </span>{dinero(articulo.originalPrice)}</s>}
    <strong>{textoPrecio(articulo.price)}</strong>
  </p>
}

const Amiga = ({ nombre, alTocar }: { nombre: string; alTocar: () => void }) => <button type="button" className="amiga" onClick={alTocar} aria-label={`Enviar ${nombre} a una amiga`} title="Enviar a una amiga"><Send size={17} aria-hidden="true" /></button>

export const TarjetaServicio = memo(function TarjetaServicio({ servicio, permisos, alVer, alAgendar, alEnviar }: { servicio: Articulo; permisos: Permisos; alVer: (a: Articulo) => void; alAgendar: (a: Articulo) => void; alEnviar: (a: Articulo) => void }) {
  const retoque = permisos.retoque ? servicio.guaranteeDays ?? 0 : 0
  return <article className="servicio">
    <div className="servicio-foto">
      <Carrusel fotos={fotosDe(servicio)} nombre={servicio.name} sizes="(min-width: 1000px) 290px, 46vw" alTocar={() => alVer(servicio)} />
      {permisos.amiga && <Amiga nombre={servicio.name} alTocar={() => alEnviar(servicio)} />}
    </div>
    <h3><button type="button" onClick={() => alVer(servicio)}>{servicio.name}</button></h3>
    <p className="servicio-detalle">{servicio.description}</p>
    <div className="servicio-datos"><Precio articulo={servicio} /><span>{duracion(servicio.durationMinutes)}</span></div>
    {retoque > 0 && <p className="servicio-retoque">Retoque gratis por {diasTexto(retoque)}</p>}
    <button type="button" className={`btn btn-ancho ${permisos.citas ? 'btn-1' : 'btn-wa'}`} onClick={() => alAgendar(servicio)}>{permisos.citas ? 'Agendar cita' : <><WhatsApp size={18} />Agendar</>}</button>
  </article>
})

export const TarjetaProducto = memo(function TarjetaProducto({ producto, permisos, enBolsa, hayWhatsApp, alVer, alAgregar, alPreguntar, alEnviar }: { producto: Articulo; permisos: Permisos; enBolsa: number; hayWhatsApp: boolean; alVer: (a: Articulo) => void; alAgregar: (a: Articulo) => void; alPreguntar: (a: Articulo) => void; alEnviar: (a: Articulo) => void }) {
  const agotado = permisos.existencia && producto.stock === 0
  return <article className={`producto ${agotado ? 'producto-agotado' : ''}`}>
    <div className="producto-foto">
      <Carrusel fotos={fotosDe(producto)} nombre={producto.name} sizes="(min-width: 1000px) 270px, 46vw" alTocar={() => alVer(producto)} />
      {agotado ? <span className="sello">Agotado</span> : enRebaja(producto) && <span className="sello sello-oferta">Rebajado</span>}
      {permisos.amiga && <Amiga nombre={producto.name} alTocar={() => alEnviar(producto)} />}
    </div>
    <div className="producto-etiqueta">
      <h3><button type="button" onClick={() => alVer(producto)}>{producto.name}</button></h3>
      <Precio articulo={producto} />
      {permisos.existencia && producto.stock > 0 && producto.stock <= 5 && <p className="quedan">{producto.stock === 1 ? 'Queda 1' : `Quedan ${producto.stock}`}</p>}
      {permisos.carrito && producto.price > 0
        ? <button type="button" className={`btn btn-ancho ${enBolsa ? 'btn-3' : 'btn-2'}`} disabled={agotado} onClick={() => alAgregar(producto)}>{agotado ? 'Agotado' : enBolsa ? <><Check size={18} aria-hidden="true" />En tu bolsa ({enBolsa})</> : <><Plus size={18} aria-hidden="true" />Agregar</>}</button>
        : permisos.carrito && !hayWhatsApp ? <button type="button" className="btn btn-ancho btn-2" disabled>No disponible</button>
        : <button type="button" className="btn btn-ancho btn-wa" onClick={() => alPreguntar(producto)}><WhatsApp size={18} />{permisos.carrito ? 'Preguntar' : 'Pedir'}</button>}
    </div>
  </article>
})
