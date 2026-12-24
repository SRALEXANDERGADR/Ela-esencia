// Las dos tarjetas de la tienda. Un servicio es un renglón de la carta, con su
// duración y su precio, y se agenda; un producto va sobre la repisa y se compra.
import { memo, useState } from 'react'
import { Check, Plus, Send } from 'lucide-react'
import { conOpcion, opcionesConFoto, precioMenor, variosPrecios } from '@/lib/opciones'
import { Foto, WhatsApp } from '../ui'
import { Carrusel } from './Galeria'
import { diasTexto, dinero, duracion, enRebaja, fotosDe, textoPrecio, type Articulo } from './util'

export type Permisos = { carrito: boolean; citas: boolean; existencia: boolean; amiga: boolean; retoque: boolean }

export function Precio({ articulo }: { articulo: Articulo }) {
  return <p className={`precio ${articulo.price > 0 ? '' : 'precio-consultar'}`}>
    {enRebaja(articulo) && <s><span className="solo-lector">Antes </span>{dinero(articulo.originalPrice)}</s>}
    <strong>{variosPrecios(articulo) && <small>Desde </small>}{textoPrecio(precioMenor(articulo))}</strong>
  </p>
}

const Amiga = ({ nombre, alTocar }: { nombre: string; alTocar: () => void }) => <button type="button" className="amiga" onClick={alTocar} aria-label={`Enviar ${nombre} a una amiga`} title="Enviar a una amiga"><Send size={17} aria-hidden="true" /></button>

export const TarjetaServicio = memo(function TarjetaServicio({ servicio, permisos, alVer, alAgendar, alEnviar }: { servicio: Articulo; permisos: Permisos; alVer: (a: Articulo) => void; alAgendar: (a: Articulo) => void; alEnviar: (a: Articulo) => void }) {
  const retoque = permisos.retoque ? servicio.guaranteeDays ?? 0 : 0
  return <article className="servicio">
    <div className="servicio-foto"><Carrusel fotos={fotosDe(servicio)} nombre={servicio.name} sizes="(min-width: 1000px) 230px, 34vw" alTocar={() => alVer(servicio)} /></div>
    <div className="servicio-texto">
      <h3><button type="button" onClick={() => alVer(servicio)}>{servicio.name}</button></h3>
      <p className="servicio-detalle">{servicio.description}</p>
      {retoque > 0 && <p className="servicio-retoque">Retoque gratis por {diasTexto(retoque)}</p>}
      <div className="servicio-linea"><span>{duracion(servicio.durationMinutes)}</span><i aria-hidden="true" /><Precio articulo={servicio} /></div>
      <div className="servicio-botones">
        <button type="button" className={`btn ${permisos.citas ? 'btn-1' : 'btn-wa'}`} onClick={() => alAgendar(servicio)}>{permisos.citas ? 'Agendar cita' : <><WhatsApp size={18} />Agendar</>}</button>
        {permisos.amiga && <button type="button" className="btn btn-2 btn-cuadrado" onClick={() => alEnviar(servicio)} aria-label={`Enviar ${servicio.name} a una amiga`} title="Enviar a una amiga"><Send size={17} aria-hidden="true" /></button>}
      </div>
    </div>
  </article>
})

export const TarjetaProducto = memo(function TarjetaProducto({ producto, permisos, enBolsa: cuantosEnBolsa, hayWhatsApp, alVer, alAgregar, alPreguntar, alEnviar }: { producto: Articulo; permisos: Permisos; enBolsa: (a: Articulo) => number; hayWhatsApp: boolean; alVer: (a: Articulo) => void; alAgregar: (a: Articulo) => void; alPreguntar: (a: Articulo) => void; alEnviar: (a: Articulo) => void }) {
  // Si sus opciones se distinguen por la foto, se escoge ahí mismo: cambian la
  // foto, el precio y el botón. Antes de escoger dice «Desde» y «Elegir».
  const opciones = producto.options ?? []
  const muestras = opcionesConFoto(producto)
  const seVen = muestras.length > 4 ? muestras.slice(0, 3) : muestras
  const [escogida, setEscogida] = useState<number | null>(null)
  const opcion = opciones.find((una) => una.id === escogida)
  const articulo = opcion ? conOpcion(producto, opcion) : producto
  const porElegir = opciones.length > 0 && !opcion
  const enBolsa = porElegir ? 0 : cuantosEnBolsa(articulo)
  const agotado = permisos.existencia && articulo.stock === 0
  return <article className={`producto ${agotado ? 'producto-agotado' : ''}`}>
    <div className="producto-foto">
      <button type="button" className="producto-ver" tabIndex={-1} aria-hidden="true" onClick={() => alVer(articulo)}><Foto src={fotosDe(articulo)[0]} alt="" sizes="(min-width: 1000px) 270px, 46vw" /></button>
      {agotado ? <span className="sello">Agotado</span> : enRebaja(producto) && <span className="sello sello-oferta">Rebajado</span>}
      {permisos.amiga && <Amiga nombre={producto.name} alTocar={() => alEnviar(producto)} />}
    </div>
    <div className="producto-etiqueta">
      <h3><button type="button" onClick={() => alVer(articulo)}>{producto.name}</button></h3>
      {seVen.length > 0 && <div className="producto-muestras" role="group" aria-label={`Opciones de ${producto.name}`}>
        {seVen.map((una) => <button type="button" key={una.id} data-agotada={una.stock === 0} aria-pressed={una.id === escogida} aria-label={`${una.name}, ${dinero(una.price)}${una.stock ? '' : ', agotado'}`} title={una.name} onClick={() => setEscogida(una.id)}><Foto src={una.image} alt="" sizes="48px" /></button>)}
        {seVen.length < muestras.length && <button type="button" className="mas cifra" aria-label={`Ver las ${muestras.length} opciones de ${producto.name}`} onClick={() => alVer(producto)}>+{muestras.length - seVen.length}</button>}
      </div>}
      <div aria-live={seVen.length ? 'polite' : undefined}><Precio articulo={articulo} />
        {opciones.length > 0 && <p className="producto-opcion">{opcion ? opcion.name : `${opciones.length} opciones`}</p>}</div>
      {!opciones.length && permisos.existencia && producto.stock > 0 && producto.stock <= 5 && <p className="quedan">{producto.stock === 1 ? 'Queda 1' : `Quedan ${producto.stock}`}</p>}
      {porElegir && !agotado
        ? <button type="button" className="btn btn-ancho btn-2" onClick={() => alVer(producto)}>Elegir<span className="solo-lector"> una opción de {producto.name}</span></button>
        : permisos.carrito && articulo.price > 0
        ? <button type="button" className={`btn btn-ancho ${enBolsa ? 'btn-3' : 'btn-2'}`} disabled={agotado} onClick={() => alAgregar(articulo)}>{agotado ? 'Agotado' : enBolsa ? <><Check size={18} aria-hidden="true" />En tu bolsa ({enBolsa})</> : <><Plus size={18} aria-hidden="true" />Agregar</>}</button>
        : permisos.carrito && !hayWhatsApp ? <button type="button" className="btn btn-ancho btn-2" disabled>No disponible</button>
        : <button type="button" className="btn btn-ancho btn-wa" onClick={() => alPreguntar(articulo)}><WhatsApp size={18} />{permisos.carrito ? 'Preguntar' : 'Pedir'}</button>}
    </div>
  </article>
})
