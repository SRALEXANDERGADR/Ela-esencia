// Buscar, filtrar y ordenar los productos. En la computadora todo va a la vista;
// en el teléfono, los filtros salen en una hoja desde abajo. Cada opción dice
// cuántos productos deja y lo puesto se quita con un toque.
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Capa, CapaCabeza } from '../ui'
import { ORDENES, SIN_FILTROS, enRebaja, filtrar, nombreTramo, type Articulo, type Filtros, type Orden } from './util'

const productos = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`

type Props = { filtros: Filtros; alCambiar: (nuevo: Partial<Filtros>) => void; todos: Articulo[]; tramos: string[]; conExistencia: boolean; cuantos: number; alAbrirHoja: (abierta: boolean) => void; hoja: boolean }

export function Herramientas({ filtros: f, alCambiar, todos, tramos, conExistencia, cuantos, hoja, alAbrirHoja }: Props) {
  const quedan = (cambio: Partial<Filtros>) => filtrar(todos, { ...f, ...cambio }, conExistencia).length
  const categorias = ['Todos', ...new Set(todos.map((a) => a.category).filter(Boolean))]
  const hayAgotados = conExistencia && todos.some((a) => a.stock === 0)
  const hayRebajas = todos.some(enRebaja)
  const extra = tramos.length > 0 || hayAgotados || hayRebajas
  const puestos = Number(Boolean(f.precio)) + Number(f.hay) + Number(f.rebaja)
  const opcion = (nombre: string, puesta: boolean, cambio: Partial<Filtros>, quitar: Partial<Filtros>) => {
    const n = quedan(cambio)
    return <button type="button" key={nombre} className="ficha-filtro" aria-pressed={puesta} disabled={!puesta && n === 0} onClick={() => alCambiar(puesta ? quitar : cambio)}>{nombre}<span>{n}</span></button>
  }
  const precios = tramos.map((t) => opcion(nombreTramo(t), f.precio === t, { precio: t }, { precio: '' }))
  const otros = <>{hayAgotados && opcion('Disponibles', f.hay, { hay: true }, { hay: false })}{hayRebajas && opcion('Rebajados', f.rebaja, { rebaja: true }, { rebaja: false })}</>
  const ordenar = <label className="ordenar"><span>Ordenar por</span><select className="entrada" value={f.orden} onChange={(event) => alCambiar({ orden: event.target.value as Orden })}>{ORDENES.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select></label>
  return <>
    <div className="herramientas">
      <label className="buscar"><Search size={19} aria-hidden="true" /><span className="solo-lector">Buscar producto</span><input type="search" value={f.busca} onChange={(event) => alCambiar({ busca: event.target.value })} placeholder="Buscar un producto" autoComplete="off" enterKeyHint="search" />{f.busca && <button type="button" onClick={() => alCambiar({ busca: '' })} aria-label="Borrar la búsqueda"><X size={18} aria-hidden="true" /></button>}</label>
      {extra && <button type="button" className="btn btn-2 abrir-filtros" onClick={() => alAbrirHoja(true)} aria-haspopup="dialog"><SlidersHorizontal size={18} aria-hidden="true" />Filtrar{puestos > 0 && <b className="cuenta">{puestos}</b>}</button>}
      {ordenar}
      <div className="categorias" role="group" aria-label="Categorías">{categorias.map((c) => <button type="button" key={c} aria-pressed={f.categoria === c} onClick={() => alCambiar({ categoria: c })}>{c}<span>{quedan({ categoria: c })}</span></button>)}</div>
      {extra && <div className="filtros-vista">
        {precios.length > 0 && <div role="group" aria-label="Precio"><b>Precio</b>{precios}</div>}
        {(hayAgotados || hayRebajas) && <div role="group" aria-label="Mostrar solo"><b>Solo</b>{otros}</div>}
      </div>}
    </div>
    <Capa abierta={hoja} alCerrar={() => alAbrirHoja(false)} nombre="Filtrar productos" className="filtros-hoja">
      <CapaCabeza titulo="Filtrar" alCerrar={() => alAbrirHoja(false)} />
      <div className="capa-cuerpo">
        {precios.length > 0 && <div role="group" aria-label="Precio"><h3>Precio</h3><div>{precios}</div></div>}
        {(hayAgotados || hayRebajas) && <div role="group" aria-label="Mostrar solo"><h3>Mostrar solo</h3><div>{otros}</div></div>}
      </div>
      <div className="capa-pie capa-pie-2">
        <button type="button" className="btn btn-2" disabled={!puestos} onClick={() => alCambiar({ precio: '', hay: false, rebaja: false })}>Quitar filtros</button>
        <button type="button" className="btn btn-1" onClick={() => alAbrirHoja(false)}>Ver {productos(cuantos)}</button>
      </div>
    </Capa>
  </>
}

/** Cuántos salen y lo que está puesto, para quitarlo con un toque. */
export function Puestos({ filtros: f, alCambiar, cuantos }: { filtros: Filtros; alCambiar: (nuevo: Partial<Filtros>) => void; cuantos: number }) {
  const lista: Array<[string, Partial<Filtros>]> = []
  if (f.busca.trim()) lista.push([`«${f.busca.trim()}»`, { busca: '' }])
  if (f.categoria !== 'Todos') lista.push([f.categoria, { categoria: 'Todos' }])
  if (f.precio) lista.push([nombreTramo(f.precio), { precio: '' }])
  if (f.hay) lista.push(['Disponibles', { hay: false }])
  if (f.rebaja) lista.push(['Rebajados', { rebaja: false }])
  return <div className="puestos">
    <p role="status">{lista.length > 0 && (cuantos ? productos(cuantos) : 'Sin resultados')}</p>
    {lista.map(([nombre, quitar]) => <button type="button" key={nombre} onClick={() => alCambiar(quitar)} aria-label={`Quitar ${nombre}`}>{nombre}<X size={15} aria-hidden="true" /></button>)}
    {lista.length > 1 && <button type="button" className="enlace" onClick={() => alCambiar({ ...SIN_FILTROS, orden: f.orden })}>Quitar todo</button>}
  </div>
}

/** Sin resultados: qué se puede hacer desde ahí. */
export function SinResultados({ filtros: f, alCambiar, servicios, alVer, enlace }: { filtros: Filtros; alCambiar: (nuevo: Partial<Filtros>) => void; servicios: Articulo[]; alVer: (a: Articulo) => void; enlace: string }) {
  const deServicio = f.busca.trim() ? filtrar(servicios, { ...SIN_FILTROS, busca: f.busca }, false).slice(0, 3) : []
  const conFiltros = f.categoria !== 'Todos' || f.precio || f.hay || f.rebaja
  return <div className="vacio vacio-productos">
    <h3>No encontramos ese producto</h3>
    {deServicio.length > 0
      ? <><p>Pero sí hay {deServicio.length === 1 ? 'un servicio' : 'servicios'} con «{f.busca.trim()}»:</p><ul>{deServicio.map((s) => <li key={s.id}><button type="button" className="enlace" onClick={() => alVer(s)}>{s.name}</button></li>)}</ul></>
      : <p>{f.busca.trim() && conFiltros ? `Busca «${f.busca.trim()}» sin los filtros, o prueba otra palabra.` : f.busca.trim() ? 'Prueba otra palabra, como «jabón» o «aceite».' : 'Quita alguno de los filtros para ver más.'}</p>}
    <div className="vacio-acciones">
      {f.busca.trim() && conFiltros && <button type="button" className="btn btn-1" onClick={() => alCambiar({ ...SIN_FILTROS, busca: f.busca })}>Buscar sin filtros</button>}
      <button type="button" className="btn btn-2" onClick={() => alCambiar(SIN_FILTROS)}>Ver todos los productos</button>
      {enlace && <a className="enlace enlace-alto" href={enlace} target="_blank" rel="noreferrer">Preguntar por WhatsApp</a>}
    </div>
  </div>
}
