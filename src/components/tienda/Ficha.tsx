// La ficha de un servicio o producto: fotos, precio, lo que trae y el botón
// que toca. En el teléfono ocupa toda la pantalla y el botón queda abajo.
import { useEffect, useState } from 'react'
import { Expand, Send, X } from 'lucide-react'
import { conOpcion } from '@/lib/opciones'
import { Cantidad, Capa, Foto, WhatsApp } from '../ui'
import { Carrusel, FotoAmpliada } from './Galeria'
import { Precio, type Permisos } from './Tarjetas'
import { diasTexto, dinero, duracion, enRebaja, fotosDe, sinPartir, type Articulo } from './util'

export function Ficha({ articulo, todos, permisos, enBolsa, enlacePedir, enlaceAgendar, textos, pagos, alCerrar, alVer, alAgregar, alAgendar, alEnviar, verBolsa }: {
  articulo: Articulo | null; todos: Articulo[]; permisos: Permisos; enBolsa: (a: Articulo) => number; enlacePedir: (a: Articulo) => string; enlaceAgendar: (a: Articulo) => string; textos: Record<string, string>; pagos: string[]
  alCerrar: () => void; alVer: (a: Articulo) => void; alAgregar: (a: Articulo, cantidad: number) => void; alAgendar: (a: Articulo) => void; alEnviar: (a: Articulo) => void; verBolsa: () => void
}) {
  // Se guarda el último para que no desaparezca mientras la ficha se cierra.
  const [ultimo, setUltimo] = useState<Articulo | null>(articulo)
  const [fotoSuelta, setFotoSuelta] = useState(0)
  const [escogida, setEscogida] = useState<number | undefined>()
  const [grande, setGrande] = useState<number | null>(null)
  const [cantidad, setCantidad] = useState(1)
  useEffect(() => {
    if (!articulo) return
    setUltimo(articulo); setFotoSuelta(0); setGrande(null); setCantidad(1); setEscogida(articulo.optionId)
    document.querySelector('.ficha-mueve')?.scrollTo({ top: 0 })
  }, [articulo])
  const pedido = articulo ?? ultimo
  if (!pedido) return null
  const producto = todos.find((otro) => otro.id === pedido.id) ?? pedido
  // Empieza en la opción que se pidió o en la primera que se puede comprar. `a`
  // es lo que se vende: el producto o la opción, con su precio y sus unidades.
  const opciones = producto.options ?? []
  const opcion = opciones.find((una) => una.id === escogida) ?? opciones.find((una) => una.stock > 0) ?? opciones[0]
  const a: Articulo = opcion ? conOpcion(producto, opcion) : producto
  // Si alguna opción tiene su foto, hay una foto por opción (la que no tiene usa
  // la principal) y pasar de foto es cambiar de opción.
  const porFoto = opciones.some((una) => una.image)
  const fotos = porFoto ? opciones.map((una) => una.image || producto.image) : fotosDe(producto)
  const foto = porFoto ? opciones.indexOf(opcion) : fotoSuelta
  const escoger = (id: number) => { setEscogida(id); if (id !== opcion?.id) setCantidad(1) }
  const setFoto = (i: number) => (porFoto ? escoger(opciones[i].id) : setFotoSuelta(i))
  const servicio = a.kind === 'servicio'
  const agotado = !servicio && permisos.existencia && a.stock === 0
  const yaTiene = enBolsa(a)
  const puedeMas = Math.max(0, a.stock - yaTiene)
  const dias = permisos.retoque ? a.guaranteeDays ?? 0 : 0
  const parecidos = todos.filter((otro) => otro.kind === a.kind && otro.id !== a.id).sort((x, y) => Number(y.category === a.category) - Number(x.category === a.category)).slice(0, 4)
  // Lo que se pregunta antes de decidirse. Sale de los textos, las políticas y el artículo.
  const datos: Array<[string, string]> = servicio
    ? [['Duración', duracion(a.durationMinutes)]]
    : [['Entrega', 'La coordinamos contigo por WhatsApp después de confirmar el pedido.'], ['Cambio', dias > 0 ? `Hasta ${diasTexto(dias)} después de recibirlo.` : 'Hasta 7 días después de recibirlo, sin abrir y en su empaque original.']]
  if (servicio && dias > 0) datos.push(['Retoque', `Gratis hasta ${diasTexto(dias)} después de tu cita.`])
  if (servicio && textos.schedule) datos.push(['Horario', sinPartir(textos.schedule)])
  if (pagos.length) datos.push(['Pago', `${pagos.join(', ')}. No se paga en la web.`])
  return <Capa abierta={Boolean(articulo)} alCerrar={alCerrar} nombre={producto.name} ancho={1000} llena className={`ficha ${servicio ? 'ficha-servicio' : ''}`}>
    <button type="button" className="btn-icono ficha-cerrar" onClick={alCerrar} aria-label="Cerrar"><X size={22} aria-hidden="true" /></button>
    <div className="ficha-mueve">
      <div className="ficha-fotos"><div>
        <div className="ficha-foto">
          <Carrusel key={a.id} fotos={fotos} nombres={porFoto ? opciones.map((una) => una.name) : undefined} nombre={producto.name} sizes="(min-width: 720px) 460px, 100vw" flechas inicio={foto} alCambiar={setFoto} alTocar={() => setGrande(foto)} />
          <button type="button" className="ficha-ampliar" onClick={() => setGrande(foto)}><Expand size={16} aria-hidden="true" />Ampliar</button>
        </div>
        {fotos.length > 1 && <div className="miniaturas" role="group" aria-label={porFoto ? 'Elegir por la foto' : 'Fotos'}>{fotos.map((url, i) => <button type="button" key={`${url}-${i}`} aria-label={porFoto ? `${opciones[i].name}, ${dinero(opciones[i].price)}` : `Ver la foto ${i + 1}`} title={porFoto ? opciones[i].name : undefined} aria-pressed={i === foto} onClick={() => setFoto(i)}><Foto src={url} alt="" sizes="72px" /></button>)}</div>}
      </div></div>
      <div className="ficha-info">
        <p className="ficha-categoria">{a.category}</p>
        <h2>{producto.name}</h2>
        {opcion && <p className="ficha-opcion" aria-live="polite">{opcion.name}<span className="solo-lector">, {dinero(opcion.price)}</span></p>}
        <div className="ficha-precio" key={opcion?.id}><Precio articulo={a} />{enRebaja(a) && <span className="ahorras">Ahorras {dinero(a.originalPrice - a.price)}</span>}</div>
        {!servicio && permisos.existencia && <p className={`hay ${agotado ? 'hay-no' : a.stock <= 5 ? 'hay-pocas' : ''}`}>{agotado ? 'Agotado por ahora' : a.stock <= 5 ? (a.stock === 1 ? 'Queda 1 unidad' : `Quedan ${a.stock} unidades`) : 'Disponible'}</p>}
        {opcion && <fieldset className="ficha-opciones"><legend>Elige una opción</legend>{opciones.map((una) => <label key={una.id} data-agotada={una.stock === 0}>
          <input type="radio" name="opcion" checked={una.id === opcion.id} onChange={() => escoger(una.id)} />
          <span>{una.name}{una.stock <= 5 && <small>{una.stock === 0 ? 'Agotado' : una.stock === 1 ? 'Queda 1' : `Quedan ${una.stock}`}</small>}</span>
          <b className="cifra">{dinero(una.price)}</b>
        </label>)}</fieldset>}
        {a.description && <p className="ficha-texto">{a.description}</p>}
        <dl className="ficha-datos">{datos.map(([nombre, dato]) => <div key={nombre}><dt>{nombre}</dt><dd>{dato}</dd></div>)}</dl>
        {permisos.amiga && <button type="button" className="enlace" onClick={() => alEnviar(producto)}><Send size={17} aria-hidden="true" />Enviar a una amiga</button>}
      </div>
      {parecidos.length > 0 && <div className="parecidos">
        <h3>{servicio ? 'Otros servicios' : 'También te puede gustar'}</h3>
        <div>{parecidos.map((otro) => <button type="button" key={otro.id} onClick={() => alVer(otro)}><Foto src={otro.image} alt="" sizes="160px" /><span>{otro.name}</span><Precio articulo={otro} /></button>)}</div>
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
    <FotoAmpliada fotos={fotos} titulos={porFoto ? opciones.map((una) => ({ nombre: una.name, precio: dinero(una.price) })) : undefined} nombre={producto.name} indice={grande} alCerrar={(ultima) => { setGrande(null); setFoto(ultima) }} />
  </Capa>
}
