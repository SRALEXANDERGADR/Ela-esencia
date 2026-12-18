// La ficha de un servicio o producto: fotos, precio, lo que trae y el botón
// que toca. En el teléfono ocupa toda la pantalla y el botón queda abajo.
import { useEffect, useState } from 'react'
import { Clock, Expand, RotateCcw, Send, X } from 'lucide-react'
import { Cantidad, Capa, Foto, WhatsApp } from '../ui'
import { Carrusel, FotoAmpliada } from './Galeria'
import { Precio, type Permisos } from './Tarjetas'
import { diasTexto, dinero, duracion, enRebaja, fotosDe, type Articulo } from './util'

export function Ficha({ articulo, todos, permisos, enBolsa, enlacePedir, enlaceAgendar, alCerrar, alVer, alAgregar, alAgendar, alEnviar, verBolsa }: {
  articulo: Articulo | null; todos: Articulo[]; permisos: Permisos; enBolsa: (id: number) => number; enlacePedir: (a: Articulo) => string; enlaceAgendar: (a: Articulo) => string
  alCerrar: () => void; alVer: (a: Articulo) => void; alAgregar: (a: Articulo, cantidad: number) => void; alAgendar: (a: Articulo) => void; alEnviar: (a: Articulo) => void; verBolsa: () => void
}) {
  // Se guarda el último para que no desaparezca mientras la ficha se cierra.
  const [ultimo, setUltimo] = useState<Articulo | null>(articulo)
  const [foto, setFoto] = useState(0)
  const [grande, setGrande] = useState<number | null>(null)
  const [cantidad, setCantidad] = useState(1)
  useEffect(() => {
    if (!articulo) return
    setUltimo(articulo); setFoto(0); setGrande(null); setCantidad(1)
    document.querySelector('.ficha-mueve')?.scrollTo({ top: 0 })
  }, [articulo])
  const a = articulo ?? ultimo
  if (!a) return null
  const fotos = fotosDe(a)
  const servicio = a.kind === 'servicio'
  const agotado = !servicio && permisos.existencia && a.stock === 0
  const yaTiene = enBolsa(a.id)
  const puedeMas = Math.max(0, a.stock - yaTiene)
  const dias = permisos.retoque ? a.guaranteeDays ?? 0 : 0
  const parecidos = todos.filter((otro) => otro.kind === a.kind && otro.id !== a.id).sort((x, y) => Number(y.category === a.category) - Number(x.category === a.category)).slice(0, 4)
  return <Capa abierta={Boolean(articulo)} alCerrar={alCerrar} nombre={a.name} ancho={1000} llena className={`ficha ${servicio ? 'ficha-servicio' : ''}`}>
    <button type="button" className="btn-icono ficha-cerrar" onClick={alCerrar} aria-label="Cerrar"><X size={22} aria-hidden="true" /></button>
    <div className="ficha-mueve">
      <div className="ficha-fotos">
        <div className="ficha-foto">
          <Carrusel key={a.id} fotos={fotos} nombre={a.name} sizes="(min-width: 720px) 460px, 100vw" flechas inicio={foto} alCambiar={setFoto} alTocar={() => setGrande(foto)} />
          <button type="button" className="ficha-ampliar" onClick={() => setGrande(foto)}><Expand size={16} aria-hidden="true" />Ampliar</button>
        </div>
        {fotos.length > 1 && <div className="miniaturas">{fotos.map((url, i) => <button type="button" key={`${url}-${i}`} aria-label={`Ver la foto ${i + 1}`} aria-pressed={i === foto} onClick={() => setFoto(i)}><Foto src={url} alt="" sizes="72px" /></button>)}</div>}
      </div>
      <div className="ficha-info">
        <p className="ficha-categoria">{a.category}</p>
        <h2>{a.name}</h2>
        <div className="ficha-precio"><Precio articulo={a} />{enRebaja(a) && <span className="ahorras">Ahorras {dinero(a.originalPrice - a.price)}</span>}</div>
        {!servicio && permisos.existencia && <p className={`hay ${agotado ? 'hay-no' : a.stock <= 5 ? 'hay-pocas' : ''}`}>{agotado ? 'Agotado por ahora' : a.stock <= 5 ? (a.stock === 1 ? 'Queda 1 unidad' : `Quedan ${a.stock} unidades`) : 'Disponible'}</p>}
        {a.description && <p className="ficha-texto">{a.description}</p>}
        <ul className="ficha-datos">
          {servicio && <li><Clock size={18} aria-hidden="true" />Dura {duracion(a.durationMinutes)}</li>}
          {dias > 0 && <li><RotateCcw size={18} aria-hidden="true" />{servicio ? `Retoque gratis hasta ${diasTexto(dias)} después de tu cita` : `Cambio hasta ${diasTexto(dias)} después de recibirlo`}</li>}
        </ul>
        {permisos.amiga && <button type="button" className="enlace" onClick={() => alEnviar(a)}><Send size={17} aria-hidden="true" />Enviar a una amiga</button>}
      </div>
      {parecidos.length > 0 && <div className="parecidos">
        <h3>{servicio ? 'Otros servicios' : 'También te puede gustar'}</h3>
        <div>{parecidos.map((otro) => <button type="button" key={otro.id} className={otro.kind === 'servicio' ? 'parecido-arco' : ''} onClick={() => alVer(otro)}><Foto src={otro.image} alt="" sizes="160px" /><span>{otro.name}</span><Precio articulo={otro} /></button>)}</div>
      </div>}
    </div>
    <div className="ficha-comprar">
      {servicio
        ? permisos.citas ? <button type="button" className="btn btn-1 btn-ancho" onClick={() => alAgendar(a)}>Agendar cita</button> : <a className="btn btn-wa btn-ancho" href={enlaceAgendar(a)} target="_blank" rel="noreferrer"><WhatsApp />Agendar por WhatsApp</a>
        : permisos.carrito && a.price > 0
          ? agotado ? <button type="button" className="btn btn-ancho" disabled>Agotado</button>
            : puedeMas === 0 ? <><p>Ya tienes en la bolsa todas las que hay ({a.stock}).</p><button type="button" className="btn btn-1" onClick={verBolsa}>Ver bolsa</button></>
            : <><Cantidad valor={Math.min(cantidad, puedeMas)} max={puedeMas} alCambiar={setCantidad} /><button type="button" className="btn btn-1" onClick={() => { alAgregar(a, Math.min(cantidad, puedeMas)); setCantidad(1) }}>Agregar a la bolsa</button></>
          : <a className="btn btn-wa btn-ancho" href={enlacePedir(a)} target="_blank" rel="noreferrer"><WhatsApp />{a.price > 0 ? 'Pedir por WhatsApp' : 'Preguntar el precio'}</a>}
    </div>
    <FotoAmpliada fotos={fotos} nombre={a.name} indice={grande} alCerrar={() => setGrande(null)} />
  </Capa>
}
