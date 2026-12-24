// Formularios del panel. Todos se abren en una ventana (en el teléfono, a
// pantalla completa), avisan si se cierran con cambios sin guardar y enseñan el
// error ahí mismo, sin perder lo escrito. Lo que envían al servidor es lo de siempre.
import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { AlertTriangle, ArrowUp, ImagePlus, Plus, Search, Trash2, X } from 'lucide-react'
import { compressImage } from '@/lib/image'
import { MAX_OPCIONES, claveDe, type Opcion } from '@/lib/opciones'
import { recordExpense, recordManualSale, recordPurchase, registerPayment, saveAppointmentAdmin, saveCustomer, saveProduct } from '@/lib/store'
import { Cantidad, Capa, CapaCabeza, Foto, Girando, IconoProducto, IconoServicio, fotoDeRespaldo, type Aviso } from '../ui'
import { FUND_LABEL, PERK_PRESETS, claveProducto, coincide, cuentas, cuantos, daysText, diaLargo, dinero, duracion, errorText, masDiasIso, niceTime, parteDia, saldoDe, toCents, usePanel, type AppointmentDraft, type CustomerDraft, type ExpenseDraft, type Fund, type Invoice, type Product, type ProductDraft, type PurchaseDraft, type SaleDraft, type SaleLine } from './comun'
import { Candado, Mini, Segmentos } from './piezas'

// ─── La ventana que comparten ──────────────────────────────────────────
type Api = { cerrar: () => void; ocupado: boolean; error: string; setError: (texto: string) => void; cambio: () => void; enviar: (tarea: () => Promise<Aviso | void>, fallo: string) => (event: FormEvent) => void }
type Props<T> = { inicial: T | null; alCerrar: () => void }

function Ventana<T extends object>({ inicial, alCerrar, nombre, ancho = 600, llena = true, children }: Props<T> & { nombre: string; ancho?: number; llena?: boolean; children: (dato: T, api: Api) => ReactNode }) {
  const p = usePanel()
  const ultimo = useRef<{ dato: T; n: number } | null>(null)
  const sucio = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  if (inicial && ultimo.current?.dato !== inicial) { ultimo.current = { dato: inicial, n: (ultimo.current?.n ?? 0) + 1 }; sucio.current = false }
  const salir = () => { sucio.current = false; setError(''); alCerrar() }
  const cerrar = async () => {
    if (ocupado) return
    if (sucio.current && !await p.confirmar({ titulo: '¿Cerrar sin guardar?', texto: 'Se pierde lo que escribiste en este formulario.', si: 'Cerrar sin guardar', no: 'Seguir editando', peligro: true })) return
    salir()
  }
  const api: Api = {
    ocupado, error, setError, cerrar, cambio: () => { sucio.current = true },
    enviar: (tarea, fallo) => async (event) => {
      event.preventDefault(); if (ocupado) return
      setOcupado(true); setError('')
      try { const aviso = await tarea(); salir(); await p.refrescar().catch(() => {}); if (aviso) p.avisar(aviso) }
      catch (caught) { setError(errorText(caught, fallo)) }
      finally { setOcupado(false) }
    },
  }
  const actual = ultimo.current
  return <Capa abierta={!!inicial} alCerrar={cerrar} nombre={nombre} ancho={ancho} llena={llena} sePuedeCerrar={!ocupado}>{actual && <div className="capa-form" key={actual.n}>{children(actual.dato, api)}</div>}</Capa>
}

function Marco({ api, titulo, detalle, boton, alEnviar, pie, apagado = false, children }: { api: Api; titulo: string; detalle?: ReactNode; boton: string; alEnviar: (event: FormEvent) => void; pie?: ReactNode; apagado?: boolean; children: ReactNode }) {
  const errorRef = useRef<HTMLParagraphElement>(null)
  return <form onSubmit={alEnviar} onChange={api.cambio}>
    <CapaCabeza titulo={titulo} detalle={detalle} alCerrar={api.cerrar} />
    <div className="capa-cuerpo formulario">{children}</div>
    <div className="capa-pie">
      {api.error && <p ref={errorRef} className="aviso-error" role="alert"><AlertTriangle size={18} aria-hidden="true" />{api.error}</p>}
      {pie}
      <button className="btn btn-1 btn-ancho" disabled={api.ocupado || apagado} data-ocupado={api.ocupado}>{api.ocupado ? <Girando texto="Guardando…" /> : boton}</button>
    </div>
  </form>
}

/** Campo de dinero con su RD$ delante. El valor es texto en pesos. */
function CampoDinero({ titulo, opcional, valor, alCambiar, nota, requerido = false, max, foco }: { titulo: string; opcional?: boolean; valor: string; alCambiar: (valor: string) => void; nota?: ReactNode; requerido?: boolean; max?: number; foco?: boolean }) {
  return <label className="campo"><span>{titulo}{opcional && <small> (opcional)</small>}</span><span className="con-prefijo"><i aria-hidden="true">RD$</i><input required={requerido} type="number" inputMode="decimal" min={0} max={max} step="0.01" value={valor} autoFocus={foco} onChange={(event) => alCambiar(event.target.value)} /></span>{nota && <em>{nota}</em>}</label>
}

/** Nombre de la clienta: al elegir una guardada se rellenan sus otros datos. */
function CampoClienta({ valor, requerido = false, alCambiar }: { valor: string; requerido?: boolean; alCambiar: (nombre: string, guardada?: { phone: string; email: string }) => void }) {
  const { data } = usePanel()
  const id = useId()
  return <label className="campo"><span>Nombre de la clienta{!requerido && <small> (opcional)</small>}</span>
    <input required={requerido} list={id} autoComplete="off" placeholder={data.customers.length ? 'Escribe o elige una guardada' : undefined} value={valor} onChange={(event) => { const nombre = event.target.value; alCambiar(nombre, data.customers.find((customer) => customer.name === nombre)) }} />
    <datalist id={id}>{data.customers.map((customer) => <option key={customer.id} value={customer.name} />)}</datalist></label>
}

/** Elegir un producto (o una de sus opciones) viendo su foto, su precio y cuántos
 * quedan. `valor` es su clave; si el producto tiene opciones y falta decir cuál,
 * se abre enseñando las suyas. Al vender salen
 * primero los más vendidos; al comprar, los que menos quedan. */
const A_LA_VISTA = 5
function ElegirProducto({ titulo = 'Producto', valor, usados = [], alCambiar, paraVender = false }: { titulo?: string; valor: string; usados?: string[]; alCambiar: (product: Product) => void; paraVender?: boolean }) {
  const { data, r } = usePanel()
  const elegido = r.vendibles.find((product) => claveProducto(product) === valor)
  const porEscoger = elegido ? undefined : r.goods.find((product) => String(product.id) === valor)
  const [abierto, setAbierto] = useState(false)
  const [escrito, setConsulta] = useState<string | null>(null)
  const consulta = escrito ?? porEscoger?.name ?? ''
  const [todos, setTodos] = useState(false)
  const [marcado, setMarcado] = useState(-1)
  const tocado = useRef(false)
  const id = useId()
  const ordenados = useMemo(() => {
    const vendidos = new Map<string, number>()
    if (paraVender) for (const order of data.orders) if (order.status !== 'Cancelado') for (const item of order.items) { const clave = claveDe(item.id, item.optionId); vendidos.set(clave, (vendidos.get(clave) ?? 0) + item.quantity) }
    const peso = (product: Product) => paraVender ? (product.stock > 0 ? -(vendidos.get(claveProducto(product)) ?? 0) : 1) : product.stock
    return [...r.vendibles].sort((a, b) => peso(a) - peso(b) || a.name.localeCompare(b.name, 'es'))
  }, [data, r, paraVender])
  const encontrados = ordenados.filter((product) => coincide(consulta, product.name, product.category))
  const lista = todos ? encontrados : encontrados.slice(0, A_LA_VISTA)
  const porQueNo = (product: Product) => paraVender && product.stock <= 0 ? 'Agotado' : usados.includes(claveProducto(product)) && claveProducto(product) !== valor ? 'Ya está en esta venta' : ''
  const cerrar = () => { setAbierto(false); setConsulta(null); setTodos(false); setMarcado(-1) }
  const elegir = (product: Product) => { if (porQueNo(product)) return; tocado.current = true; alCambiar(product); cerrar() }
  const mover = (salto: number) => { const siguiente = Math.min(lista.length - 1, Math.max(0, marcado + salto)); setMarcado(siguiente); document.getElementById(`${id}-${siguiente}`)?.scrollIntoView({ block: 'nearest' }) }
  const datos = (product: Product) => <><Mini product={product} /><span className="elegir-datos"><strong>{product.name}</strong><span>{product.price > 0 ? dinero(product.price) : 'A consultar'}, {porQueNo(product).toLowerCase() || (product.stock === 1 ? 'queda 1' : product.stock > 0 ? `quedan ${product.stock}` : 'agotado')}</span></span></>

  if (elegido && !abierto) return <div className="campo"><span>{titulo}</span><div className="elegido">{datos(elegido)}<button type="button" className="btn btn-3 btn-ch" autoFocus={tocado.current} aria-label={`Cambiar de producto, ahora es ${elegido.name}`} onClick={() => { tocado.current = true; setAbierto(true) }}>Cambiar</button></div></div>
  return <div className="campo elegir">
    <label htmlFor={id} className="campo-titulo">{porEscoger && escrito === null ? 'Escoge cuál opción' : titulo}</label>
    <div className="buscar-lista"><Search size={19} aria-hidden="true" />
      <input id={id} className="entrada" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls={`${id}-lista`} aria-activedescendant={marcado >= 0 && lista[marcado] ? `${id}-${marcado}` : undefined}
        autoFocus={tocado.current} placeholder="Busca por nombre o categoría" value={consulta} onChange={(event) => { event.stopPropagation(); setConsulta(event.target.value); setMarcado(event.target.value ? 0 : -1) }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); mover(event.key === 'ArrowDown' ? 1 : -1) }
          if (event.key === 'Enter') { event.preventDefault(); if (lista[marcado]) elegir(lista[marcado]) }
        }} />
      {consulta && <button type="button" aria-label="Borrar la búsqueda" onClick={() => { setConsulta(''); setMarcado(-1); document.getElementById(id)?.focus() }}><X size={18} aria-hidden="true" /></button>}</div>
    {lista.length > 0
      ? <ul className="elegir-lista" id={`${id}-lista`} role="listbox" aria-label="Productos">{lista.map((product, i) => <li key={claveProducto(product)} id={`${id}-${i}`} role="option" aria-selected={i === marcado} aria-disabled={!!porQueNo(product)} onClick={() => elegir(product)}>{datos(product)}</li>)}</ul>
      : <p className="nota" id={`${id}-lista`}>{r.vendibles.length ? `Ningún producto se llama «${consulta}».` : 'Todavía no hay productos.'}</p>}
    {(encontrados.length > lista.length || elegido) && <div className="elegir-pie">
      {encontrados.length > lista.length && <button type="button" className="enlace" onClick={() => setTodos(true)}>Ver los {encontrados.length} {consulta ? 'que coinciden' : 'productos'}</button>}
      {elegido && <button type="button" className="enlace" onClick={cerrar}>Dejar el que estaba</button>}
    </div>}
  </div>
}

/** Opciones grandes para tocar, en vez de una lista desplegable. */
function Opciones<T extends string>({ titulo, valor, alCambiar, opciones }: { titulo: string; valor: T; alCambiar: (valor: T) => void; opciones: Array<[T, string, ReactNode?]> }) {
  const nombre = useId()
  return <fieldset className="opciones"><legend>{titulo}</legend>{opciones.map(([id, texto, nota]) => <label key={id}><input type="radio" name={nombre} checked={valor === id} onChange={() => alCambiar(id)} /><span><strong>{texto}</strong>{nota && <small>{nota}</small>}</span></label>)}</fieldset>
}

// ─── Servicio o producto ───────────────────────────────────────────────
const MAX_FOTOS = 11
export async function subirFoto(file: File) {
  const compressed = await compressImage(file)
  const body = new FormData(); body.append('file', compressed)
  const response = await fetch('/api/upload', { method: 'POST', body })
  const result = await response.json() as { url?: string; error?: string }
  if (!response.ok || !result.url) throw new Error(result.error || 'No pudimos subir la imagen.')
  return result.url
}

/** Un servicio lleva varias fotos del mismo trabajo; un producto, UNA sola: las
 * de otros tamaños o presentaciones van en sus opciones, cada una con su precio. */
function Fotos({ fotos: todas, tipo, alCambiar, alSubir, subiendo }: { fotos: string[]; tipo: string; alCambiar: (fotos: string[]) => void; alSubir: (archivos: File[]) => void; subiendo: number }) {
  const [lleva, setLleva] = useState<number | null>(null)
  const [encima, setEncima] = useState(false)
  const [enlace, setEnlace] = useState('')
  const una = tipo === 'producto'
  const fotos = una ? todas.slice(0, 1) : todas
  const deAntes = una ? todas.slice(1) : []
  const mover = (de: number, a: number) => { if (de === a) return; const nuevas = [...fotos]; const [foto] = nuevas.splice(de, 1); nuevas.splice(a, 0, foto); alCambiar(nuevas) }
  const agregarEnlace = () => { const url = enlace.trim(); if (!url) return; if (una) alCambiar([url, ...deAntes.filter((foto) => foto !== url)]); else if (!fotos.includes(url) && fotos.length < MAX_FOTOS) alCambiar([...fotos, url]); setEnlace('') }
  return <section className="fotos" data-una={una} data-encima={encima}
    onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setEncima(true) } }} onDragLeave={() => setEncima(false)}
    onDrop={(event) => { if (!event.dataTransfer.files.length) return; event.preventDefault(); setEncima(false); alSubir(Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith('image/'))) }}>
    <h3>{una ? 'Foto principal' : <>Fotos <small>{fotos.length} de {MAX_FOTOS}</small></>}</h3>
    <ul data-tipo={tipo}>
      {fotos.map((url, index) => <li key={url} data-principal={index === 0} data-lleva={lleva === index} draggable={!una} onDragStart={(event) => { setLleva(index); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setLleva(null)} onDragOver={(event) => { if (lleva !== null) event.preventDefault() }} onDrop={(event) => { if (lleva !== null) { event.preventDefault(); event.stopPropagation(); mover(lleva, index); setLleva(null) } }}>
        <img src={url} alt={`Foto ${index + 1}`} width={160} height={160} draggable={false} onError={fotoDeRespaldo} />
        {una ? null : index === 0 ? <span>Principal</span> : <button type="button" onClick={() => mover(index, 0)}>Hacer principal</button>}
        <button type="button" className="fotos-quitar" aria-label={una ? 'Quitar la foto' : `Quitar la foto ${index + 1}`} onClick={() => alCambiar(todas.filter((foto) => foto !== url))}><X size={17} aria-hidden="true" /></button>
      </li>)}
      {Array.from({ length: subiendo }, (_, i) => <li key={`sube${i}`} className="fotos-subiendo"><Girando /><span>Subiendo…</span></li>)}
      {(una ? !subiendo : fotos.length + subiendo < MAX_FOTOS) && <li className="fotos-nueva"><label><ImagePlus size={26} aria-hidden="true" /><span>{una ? (fotos.length ? 'Cambiar' : 'Agregar foto') : fotos.length ? 'Agregar' : 'Agregar fotos'}</span><input className="solo-lector" multiple={!una} disabled={subiendo > 0} type="file" accept="image/*" onChange={(event) => { if (event.target.files?.length) alSubir(Array.from(event.target.files)); event.target.value = '' }} /></label></li>}
    </ul>
    <p className="campo-nota">{una ? 'Es la que sale en la tienda. Para enseñar otro tamaño o presentación, agrégalo abajo como opción: cada una lleva su foto y su precio.' : fotos.length > 1 ? 'La primera es la principal. En la computadora puedes arrastrarlas para ordenarlas.' : 'La primera es la que sale en la tienda. Puedes elegir varias a la vez.'}</p>
    <details className="desplegar"><summary>O pegar el enlace de una foto</summary><div className="pegar"><input className="entrada" type="url" aria-label="Enlace de la foto" placeholder="https://…" value={enlace} onChange={(event) => setEnlace(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); agregarEnlace() } }} /><button type="button" className="btn btn-2" onClick={agregarEnlace}>{una ? 'Poner' : 'Agregar'}</button></div></details>
    {deAntes.length > 0 && <div className="fotos-antes">
      <p>{deAntes.length === 1 ? 'Este producto tiene otra foto de antes, que ya no sale en la tienda.' : `Este producto tiene otras ${deAntes.length} fotos de antes, que ya no salen en la tienda.`} Toca una para ponerla de principal.</p>
      <div>{deAntes.map((url, index) => <button type="button" key={url} aria-label={`Poner de principal la foto ${index + 2}`} onClick={() => alCambiar([url, ...todas.filter((foto) => foto !== url)])}><img src={url} alt="" loading="lazy" onError={fotoDeRespaldo} /></button>)}</div>
      <button type="button" className="enlace" onClick={() => alCambiar(fotos)}>{deAntes.length === 1 ? 'Borrar esa foto' : 'Borrar esas fotos'}</button>
    </div>}
  </section>
}

/** Una opción mientras se edita: el dinero y las unidades, como se escriben.
 * Las nuevas llevan un número negativo; el 0 es la que se queda con lo que ya
 * tenía el producto. El servidor les da el suyo. */
type OpcionBorrador = { id: number; name: string; precio: string; unidades: string; image: string }
const aBorrador = (option: Opcion): OpcionBorrador => ({ id: option.id, name: option.name, precio: String(option.price / 100), unidades: String(option.stock), image: option.image })

/** Las opciones del producto, en el orden en que salen en la tienda. */
function EditorOpciones({ principal, opciones, conExistencia, conLotes, subiendo, alCambiar, alSubir, alQuitar }: { principal: string; opciones: OpcionBorrador[]; conExistencia: boolean; conLotes: boolean; subiendo: number | null; alCambiar: (opciones: OpcionBorrador[]) => void; alSubir: (id: number, archivo: File) => void; alQuitar: (id: number) => void }) {
  const lista = useRef<HTMLUListElement>(null)
  const poner = (id: number, parte: Partial<OpcionBorrador>) => alCambiar(opciones.map((opcion) => (opcion.id === id ? { ...opcion, ...parte } : opcion)))
  const subir = (index: number) => { const copia = [...opciones]; copia.splice(index - 1, 0, ...copia.splice(index, 1)); alCambiar(copia) }
  const agregar = () => {
    alCambiar([...opciones, opcionNueva(opciones)])
    setTimeout(() => lista.current?.querySelector<HTMLInputElement>('li:last-child .opcion-nombre input')?.focus(), 40)
  }
  return <section className="editor-opciones">
    <h3>Opciones <small>{opciones.length} de {MAX_OPCIONES}</small></h3>
    <ul ref={lista}>{opciones.map((opcion, index) => {
      const nombre = opcion.name.trim() || `la opción ${index + 1}`
      // Con lotes, las unidades de una opción nueva se suman con «Reponer».
      const empiezaEnCero = conLotes && opcion.id < 0
      return <li key={opcion.id}>
        <label className="opcion-foto" data-prestada={!opcion.image}>{(opcion.image || principal) && <img src={opcion.image || principal} alt="" onError={fotoDeRespaldo} />}{subiendo === opcion.id ? <Girando /> : !opcion.image && <ImagePlus size={22} aria-hidden="true" />}<span className="solo-lector">{opcion.image ? 'Cambiar' : 'Poner'} la foto de {nombre}</span><input className="solo-lector" type="file" accept="image/*" disabled={subiendo !== null} onChange={(event) => { const archivo = event.target.files?.[0]; if (archivo) alSubir(opcion.id, archivo); event.target.value = '' }} /></label>
        <label className="campo opcion-nombre"><span>Opción {index + 1}</span><input required maxLength={60} autoComplete="off" value={opcion.name} placeholder={['El set completo', 'Solo el jabón', 'Solo la mantequilla'][index] ?? '200 g'} onChange={(event) => poner(opcion.id, { name: event.target.value })} /></label>
        <div className="opcion-mover">
          {index > 0 && <button type="button" className="btn-icono" aria-label={`Subir ${nombre}`} title="Subir" onClick={() => subir(index)}><ArrowUp size={19} aria-hidden="true" /></button>}
          <button type="button" className="btn-icono btn-icono-peligro" aria-label={`Quitar ${nombre}`} title="Quitar" onClick={() => alQuitar(opcion.id)}><Trash2 size={19} aria-hidden="true" /></button>
        </div>
        <div className="opcion-cuentas"><CampoDinero titulo="Precio" requerido valor={opcion.precio} alCambiar={(precio) => poner(opcion.id, { precio })} />
        {conExistencia && (empiezaEnCero
          ? <div className="campo"><span>Unidades</span><p className="opcion-cero">Empieza en 0. Súmale con «Reponer».</p></div>
          : <label className="campo"><span>Unidades</span><input required type="number" inputMode="numeric" min={0} value={opcion.unidades} onChange={(event) => poner(opcion.id, { unidades: event.target.value })} /></label>)}</div>
        {opcion.image && <button type="button" className="enlace" onClick={() => poner(opcion.id, { image: '' })}>Quitar la foto de esta opción</button>}
      </li>
    })}</ul>
    {opciones.length < MAX_OPCIONES && <button type="button" className="btn btn-2 btn-ancho" onClick={agregar}><Plus size={18} aria-hidden="true" />Agregar otra opción</button>}
    <p className="campo-nota">La clienta escoge una en la misma tarjeta. Al pasar de foto en la tienda cambian también el nombre y el precio. Si una opción no tiene foto, usa la principal.</p>
  </section>
}
const opcionNueva = (opciones: OpcionBorrador[]): OpcionBorrador => ({ id: Math.min(0, ...opciones.map((opcion) => opcion.id)) - 1, name: '', precio: '', unidades: '0', image: '' })

function Interruptor({ activo, alCambiar, titulo, nota }: { activo: boolean; alCambiar: (activo: boolean) => void; titulo: string; nota: string }) {
  return <label className="interruptor interruptor-campo"><span><strong>{titulo}</strong><small>{nota}</small></span><input type="checkbox" role="switch" className="solo-lector" checked={activo} onChange={(event) => alCambiar(event.target.checked)} /><i aria-hidden="true" /></label>
}

/** Así se verá en la tienda mientras se edita (solo en pantallas grandes). */
function Muestra({ kind, nombre, precio, desde, antes, foto, retoque, minutos }: { kind: string; nombre: string; precio: number; desde: boolean; antes: number; foto: string; retoque: number; minutos: number }) {
  const servicio = kind === 'servicio'
  return <aside className="muestra" data-tipo={kind} aria-hidden="true">
    <p>Así se verá en la tienda</p>
    <div><span className="muestra-foto"><Foto src={foto} alt="" sizes="240px" /></span>
      <strong>{nombre || (servicio ? 'Nombre del servicio' : 'Nombre del producto')}</strong>
      {servicio && <span>{duracion(minutos || 0)}{retoque > 0 && `, retoque gratis ${daysText(retoque)}`}</span>}
      <b>{precio > 0 ? <>{desde && 'Desde '}{dinero(precio)}{antes > precio && <s>{dinero(antes)}</s>}</> : 'Precio a consultar'}</b></div>
  </aside>
}

function CuerpoArticulo({ inicial, api, alCrearProducto }: { inicial: ProductDraft; api: Api; alCrearProducto: (id: number) => void }) {
  const p = usePanel()
  const { can, demo, data } = p
  const aPesos = (centavos: number) => (centavos ? String(centavos / 100) : '')
  const [d, setD] = useState({ ...inicial, precio: inicial.id ? String(inicial.price / 100) : '', antes: aPesos(inicial.originalPrice), unidades: String(inicial.stock), minutos: String(inicial.durationMinutes), fotos: [inicial.image, ...inicial.images].filter(Boolean), opciones: inicial.options.map(aBorrador) })
  const [subiendoOpcion, setSubiendoOpcion] = useState<number | null>(null)
  const [subiendo, setSubiendo] = useState(0)
  const fotosRef = useRef(d.fotos); fotosRef.current = d.fotos
  const poner = (cambio: Partial<typeof d>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const servicio = d.kind === 'servicio'
  const lista = useId()
  const categorias = useMemo(() => Array.from(new Set(data.products.filter((product) => product.kind === d.kind).map((product) => product.category))), [data, d.kind])
  const nuevoPorLotes = !servicio && !d.id && can('lotes')
  const conOpciones = !servicio && d.opciones.length > 0
  const estrenarOpciones = () => {
    // La primera se queda con lo que el producto ya tenía.
    const primera = { id: 0, name: '', precio: d.precio, unidades: d.unidades, image: '' }
    poner({ opciones: [primera, opcionNueva([primera])] })
  }
  const quitarOpcion = (id: number) => {
    const sinVender = data.purchases.reduce((sum, lot) => sum + (id > 0 && lot.productId === d.id && lot.optionId === id ? lot.remainingQuantity : 0), 0)
    if (sinVender) { api.setError(`A esa opción le quedan ${sinVender} sin vender. Para quitarla, borra antes esa compra en «Ver sus compras».`); return }
    const quitada = d.opciones.find((opcion) => opcion.id === id)
    const quedan = d.opciones.filter((opcion) => opcion.id !== id)
    // Con una sola ya no hay qué escoger: vuelve a ser un producto normal.
    if (quedan.length < 2) { poner({ opciones: [], precio: quedan[0]?.precio ?? d.precio, unidades: id === 0 ? quitada!.unidades : quedan[0]?.unidades ?? d.unidades }); return }
    // Si se quita la que tenía lo del producto, pasa a la que sigue.
    poner({ opciones: id === 0 ? quedan.map((opcion, index) => (index ? opcion : { ...opcion, id: 0, unidades: quitada!.unidades })) : quedan })
  }
  const subirDeOpcion = async (id: number, archivo: File) => {
    setSubiendoOpcion(id); api.setError('')
    try { const image = await subirFoto(archivo); api.cambio(); setD((antes) => ({ ...antes, opciones: antes.opciones.map((opcion) => (opcion.id === id ? { ...opcion, image } : opcion)) })) }
    catch (caught) { api.setError(errorText(caught, 'No pudimos subir la foto.')) }
    finally { setSubiendoOpcion(null) }
  }
  const subir = async (archivos: File[]) => {
    if (!servicio) {
      if (!archivos[0]) return
      setSubiendo(1); api.setError('')
      try { const url = await subirFoto(archivos[0]); poner({ fotos: [url, ...fotosRef.current.slice(1)] }) }
      catch (caught) { api.setError(errorText(caught, 'No pudimos subir la foto.')) }
      finally { setSubiendo(0) }
      return
    }
    const caben = archivos.slice(0, MAX_FOTOS - fotosRef.current.length)
    api.setError(caben.length < archivos.length ? `Máximo ${MAX_FOTOS} fotos por artículo: se suben las primeras ${caben.length}.` : '')
    setSubiendo(caben.length)
    try { for (const archivo of caben) { const url = await subirFoto(archivo); poner({ fotos: [...fotosRef.current, url] }); fotosRef.current = [...fotosRef.current, url]; setSubiendo((n) => n - 1) } }
    catch (caught) { api.setError(errorText(caught, 'No pudimos subir una de las fotos.')) }
    finally { setSubiendo(0) }
  }
  const guardar = api.enviar(async () => {
    const { precio, antes, unidades, minutos, fotos, opciones, options: _antes, ...resto } = d
    const id = await saveProduct({ data: { ...resto, options: conOpciones ? opciones.map((opcion) => ({ id: opcion.id, name: opcion.name, price: toCents(opcion.precio), stock: Number(opcion.unidades), image: opcion.image })) : [], image: fotos[0] ?? '', images: fotos.slice(1), price: conOpciones ? toCents(opciones[0].precio) : toCents(precio), originalPrice: conOpciones ? 0 : toCents(antes), stock: Number(unidades), durationMinutes: Number(minutos), guaranteeDays: Math.max(0, Math.round(Number(d.guaranteeDays) || 0)) } })
    // Un producto nuevo empieza en 0: se abre «Reponer» para registrar cuántas
    // unidades compraste y a cuánto.
    if (nuevoPorLotes) { alCrearProducto(Number(id)); return { titulo: 'Producto creado', texto: conOpciones ? 'Ahora registra cuántas compraste de cada opción y a cuánto.' : 'Ahora registra cuántas compraste y a cuánto.' } }
    return { titulo: d.id ? 'Cambios guardados' : servicio ? 'Servicio creado' : 'Producto creado' }
  }, 'No pudimos guardar el artículo.')
  const precios = d.opciones.map((opcion) => toCents(opcion.precio)).filter(Boolean)
  const precio = conOpciones ? Math.min(...(precios.length ? precios : [0])) : toCents(d.precio); const antes = conOpciones ? 0 : toCents(d.antes)

  return <Marco api={api} titulo={`${d.id ? 'Editar' : 'Nuevo'} ${servicio ? 'servicio' : 'producto'}`} boton={d.id ? 'Guardar cambios' : servicio ? 'Crear servicio' : 'Crear producto'} apagado={subiendo > 0 || subiendoOpcion !== null} alEnviar={guardar}>
    <div className="articulo">
      <div className="formulario">
        <Segmentos nombre="Tipo" valor={d.kind} alCambiar={(kind) => poner({ kind })} opciones={[['servicio', <><IconoServicio size={20} />Servicio</>], ['producto', <><IconoProducto size={20} />Producto</>]]} />
        <Fotos fotos={d.fotos} tipo={d.kind} alCambiar={(fotos) => poner({ fotos })} alSubir={subir} subiendo={subiendo} />
        <label className="campo"><span>Nombre</span><input required value={d.name} onChange={(event) => poner({ name: event.target.value })} /></label>
        <label className="campo"><span>Categoría</span><input required list={lista} placeholder={servicio ? 'Cejas, Pestañas…' : 'Jabones, Mantequillas…'} value={d.category} onChange={(event) => poner({ category: event.target.value })} /><datalist id={lista}>{categorias.map((categoria) => <option key={categoria} value={categoria} />)}</datalist></label>
        {categorias.length > 0 && !categorias.includes(d.category) && <div className="rapidos" role="group" aria-label="Categorías que ya usas">{categorias.slice(0, 8).map((categoria) => <button key={categoria} type="button" onClick={() => poner({ category: categoria })}>{categoria}</button>)}</div>}
        <label className="campo"><span>Descripción</span><textarea required rows={4} value={d.description} onChange={(event) => poner({ description: event.target.value })} /></label>
        {conOpciones && <EditorOpciones principal={d.fotos[0] ?? ''} opciones={d.opciones} conExistencia={can('existencia')} conLotes={can('lotes')} subiendo={subiendoOpcion} alCambiar={(opciones) => poner({ opciones })} alSubir={subirDeOpcion} alQuitar={quitarOpcion} />}
        {!conOpciones && <div className="campos-2">
          <CampoDinero titulo="Precio" requerido valor={d.precio} alCambiar={(valor) => poner({ precio: valor })} nota="Con 0 sale «Precio a consultar»." />
          <CampoDinero titulo="Precio de antes" opcional valor={d.antes} alCambiar={(valor) => poner({ antes: valor })} nota={antes > 0 && antes <= precio ? 'Tiene que ser mayor que el precio para que salga tachado.' : 'Sale tachado, como oferta.'} />
        </div>}
        {!servicio && !conOpciones && (can('opciones')
          ? <div className="campo"><button type="button" className="btn btn-2 btn-ancho" onClick={estrenarOpciones}><Plus size={18} aria-hidden="true" />Agregar opciones con otro precio</button><em>Para vender aquí mismo otro tamaño, o un set junto y por separado, cada uno con su precio y su foto.</em></div>
          : demo && <Candado funcion="opciones" texto="Opciones con distinto precio en un mismo producto" />)}
        {servicio
          ? <div className="campo"><label htmlFor={`${lista}-min`} className="campo-titulo">Duración en minutos</label><input id={`${lista}-min`} required type="number" inputMode="numeric" min={5} step={5} value={d.minutos} onChange={(event) => poner({ minutos: event.target.value })} /><div className="rapidos" role="group" aria-label="Duraciones comunes">{[30, 45, 60, 90, 120].map((min) => <button key={min} type="button" aria-pressed={Number(d.minutos) === min} onClick={() => poner({ minutos: String(min) })}>{duracion(min)}</button>)}</div></div>
          : can('existencia') && !conOpciones && (nuevoPorLotes
            ? <p className="aviso-suave">Un producto nuevo empieza en 0. Al guardarlo se abre «Registrar compra» para poner cuántas compraste y a cuánto.</p>
            : <label className="campo"><span>Unidades en existencia</span><input required type="number" inputMode="numeric" min={0} value={d.unidades} onChange={(event) => poner({ unidades: event.target.value })} /><em>{can('lotes') ? 'Para sumar unidades usa «Reponer» (así queda lo que costaron). Cambia este número solo para corregir.' : 'Pon cuántas unidades tienes. Baja solo cada vez que vendes; cámbialo cuando recibas más.'}</em></label>)}
        {can('retoque') ? <div className="campo">
          <label htmlFor={`${lista}-ret`} className="campo-titulo">{servicio ? 'Retoque gratis después de la cita' : 'Días para cambio después de recibirlo'}</label>
          <div className="rapidos" role="group" aria-label="Días">{(PERK_PRESETS[d.kind] ?? PERK_PRESETS.producto).map((days) => <button key={days} type="button" aria-pressed={Number(d.guaranteeDays || 0) === days} onClick={() => poner({ guaranteeDays: days })}>{days ? daysText(days) : servicio ? 'Sin retoque' : 'Sin cambio'}</button>)}</div>
          <span className="otro-numero"><label htmlFor={`${lista}-ret`}>Otro número de días</label><input id={`${lista}-ret`} type="number" inputMode="numeric" min={0} max={365} value={d.guaranteeDays || 0} onChange={(event) => poner({ guaranteeDays: Number(event.target.value) })} /></span>
          <em>Sale en la tienda, en «Mis citas y pedidos» y en la factura. Las condiciones se cambian en Textos, Retoque y cambios.</em>
        </div> : demo && <Candado funcion="retoque" texto="Retoque gratis y días para cambio" />}
        <Interruptor activo={d.active} alCambiar={(active) => poner({ active })} titulo="Visible en la tienda" nota="Apágalo para esconderlo sin borrarlo." />
        <Interruptor activo={d.featured} alCambiar={(featured) => poner({ featured })} titulo="Destacado" nota="Sale de primero en la tienda." />
      </div>
      <Muestra kind={d.kind} nombre={d.name} precio={precio} desde={conOpciones && new Set(precios).size > 1} antes={antes} foto={d.fotos[0] ?? ''} retoque={can('retoque') ? Number(d.guaranteeDays) : 0} minutos={Number(d.minutos)} />
    </div>
  </Marco>
}
export function FormArticulo({ inicial, alCerrar, alCrearProducto }: Props<ProductDraft> & { alCrearProducto: (id: number) => void }) {
  return <Ventana inicial={inicial} alCerrar={alCerrar} nombre="Servicio o producto" ancho={940}>{(dato, api) => <CuerpoArticulo inicial={dato} api={api} alCrearProducto={alCrearProducto} />}</Ventana>
}

// ─── Clienta ───────────────────────────────────────────────────────────
function CuerpoCliente({ inicial, api }: { inicial: CustomerDraft; api: Api }) {
  const [d, setD] = useState(inicial)
  return <Marco api={api} titulo={d.id ? 'Editar clienta' : 'Nueva clienta'} boton={d.id ? 'Guardar cambios' : 'Guardar clienta'} alEnviar={api.enviar(async () => { await saveCustomer({ data: d }); return { titulo: 'Clienta guardada' } }, 'No pudimos guardar la clienta.')}>
    <label className="campo"><span>Nombre completo</span><input required autoComplete="off" value={d.name} onChange={(event) => setD({ ...d, name: event.target.value })} /></label>
    <div className="campos-2">
      <label className="campo"><span>Teléfono</span><input required type="tel" inputMode="tel" autoComplete="off" value={d.phone} onChange={(event) => setD({ ...d, phone: event.target.value })} /></label>
      <label className="campo"><span>Correo <small>(opcional)</small></span><input type="email" autoComplete="off" value={d.email} onChange={(event) => setD({ ...d, email: event.target.value })} /></label>
    </div>
    <label className="campo"><span>Dirección <small>(opcional)</small></span><input autoComplete="off" value={d.address} onChange={(event) => setD({ ...d, address: event.target.value })} /></label>
    <label className="campo"><span>Notas <small>(opcional)</small></span><textarea rows={3} placeholder="Por ejemplo: alérgica al látex, prefiere las tardes" value={d.notes} onChange={(event) => setD({ ...d, notes: event.target.value })} /></label>
  </Marco>
}
export const FormCliente = (props: Props<CustomerDraft>) => <Ventana {...props} nombre="Datos de la clienta" ancho={560}>{(dato, api) => <CuerpoCliente inicial={dato} api={api} />}</Ventana>

// ─── Cita ──────────────────────────────────────────────────────────────
function CuerpoCita({ inicial, api }: { inicial: AppointmentDraft; api: Api }) {
  const p = usePanel()
  const { services, today } = p.r
  const [d, setD] = useState(inicial)
  const poner = (cambio: Partial<AppointmentDraft>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const ocupadas = p.data.appointments.filter((item) => item.date === d.date && item.status !== 'Cancelada').sort((a, b) => a.time.localeCompare(b.time))
  const choca = ocupadas.find((item) => item.time === d.time)
  return <Marco api={api} titulo="Nueva cita" boton="Agendar cita" alEnviar={api.enviar(async () => { await saveAppointmentAdmin({ data: d }); return { titulo: 'Cita agendada', texto: `${diaLargo(d.date)}, ${niceTime(d.time)}` } }, 'No pudimos agendar la cita.')}>
    <label className="campo"><span>Servicio</span><select required value={d.serviceId} onChange={(event) => poner({ serviceId: Number(event.target.value) })}>{services.map((service) => <option key={service.id} value={service.id}>{service.name}, {service.price > 0 ? dinero(service.price) : 'precio a consultar'}</option>)}</select></label>
    <div className="campo"><label htmlFor="cita-fecha" className="campo-titulo">Día</label>
      <div className="rapidos rapidos-dias" role="group" aria-label="Próximos días">{Array.from({ length: 7 }, (_, i) => masDiasIso(today, i)).map((fecha, i) => { const parte = parteDia(fecha); return <button key={fecha} type="button" aria-pressed={d.date === fecha} onClick={() => poner({ date: fecha })}><span aria-hidden="true">{i === 0 ? 'Hoy' : parte.semana}</span><b aria-hidden="true">{parte.dia}</b><i className="solo-lector">{diaLargo(fecha)}</i></button> })}</div>
      <input id="cita-fecha" required type="date" value={d.date} onChange={(event) => poner({ date: event.target.value })} /></div>
    <label className="campo"><span>Hora</span><input required type="time" value={d.time} onChange={(event) => poner({ time: event.target.value })} />
      {choca ? <em className="alerta-texto">A esa hora ya tienes a {choca.customerName} ({choca.serviceName}).</em> : ocupadas.length > 0 && <em>Ese día ya tienes {cuantos(ocupadas.length, 'cita', 'citas')}: {ocupadas.map((item) => niceTime(item.time)).join(', ')}</em>}</label>
    <div className="campos-2">
      <CampoClienta requerido valor={d.name} alCambiar={(name, guardada) => poner({ name, ...(guardada ? { phone: guardada.phone, email: guardada.email } : {}) })} />
      <label className="campo"><span>Teléfono</span><input required type="tel" inputMode="tel" autoComplete="off" value={d.phone} onChange={(event) => poner({ phone: event.target.value })} /></label>
    </div>
    <label className="campo"><span>Correo <small>(opcional)</small></span><input type="email" autoComplete="off" value={d.email} onChange={(event) => poner({ email: event.target.value })} /></label>
    <label className="campo"><span>Notas <small>(opcional)</small></span><textarea rows={2} value={d.notes} onChange={(event) => poner({ notes: event.target.value })} /></label>
  </Marco>
}
export const FormCita = (props: Props<AppointmentDraft>) => <Ventana {...props} nombre="Nueva cita" ancho={580}>{(dato, api) => <CuerpoCita inicial={dato} api={api} />}</Ventana>

// ─── Abono ─────────────────────────────────────────────────────────────
const METODOS: Array<[string, string]> = [['Efectivo', 'Efectivo'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta']]
function CuerpoAbono({ invoice, api }: { invoice: Invoice; api: Api }) {
  const saldo = saldoDe(invoice)
  const [monto, setMonto] = useState(String(saldo / 100))
  const [metodo, setMetodo] = useState('Efectivo')
  const [nota, setNota] = useState('')
  const queda = saldo - toCents(monto)
  const rapido = (centavos: number) => { api.cambio(); setMonto(String(centavos / 100)) }
  return <Marco api={api} titulo="Registrar abono" detalle={`${invoice.customerName}, factura ${invoice.folio}`} boton={`Registrar ${toCents(monto) > 0 ? dinero(toCents(monto)) : 'abono'}`} apagado={toCents(monto) <= 0 || queda < 0}
    alEnviar={api.enviar(async () => { await registerPayment({ data: { invoiceId: invoice.id, amount: toCents(monto), method: metodo, note: nota } }); return { titulo: 'Abono registrado', texto: queda > 0 ? `Faltan ${dinero(queda)}` : 'La factura quedó pagada' } }, 'No pudimos registrar el abono.')}>
    <p className="saldo-grande"><span>Falta por pagar</span><strong>{dinero(saldo)}</strong></p>
    <div className="campo-junto"><CampoDinero titulo="Cuánto te pagó" requerido foco max={saldo / 100} valor={monto} alCambiar={setMonto} nota={queda < 0 ? <span className="alerta-texto">No puede ser más de lo que falta.</span> : queda > 0 ? `Después quedan ${dinero(queda)}.` : 'Con esto queda pagada completa.'} />
      <div className="rapidos" role="group" aria-label="Montos rápidos"><button type="button" aria-pressed={toCents(monto) === saldo} onClick={() => rapido(saldo)}>Todo</button><button type="button" aria-pressed={toCents(monto) === Math.round(saldo / 2)} onClick={() => rapido(Math.round(saldo / 2))}>La mitad</button></div></div>
    <div className="campo"><span>Cómo te pagó</span><Segmentos nombre="Método de pago" valor={metodo} alCambiar={(nuevo) => { api.cambio(); setMetodo(nuevo) }} opciones={METODOS} /></div>
    <label className="campo"><span>Nota <small>(opcional)</small></span><input placeholder="Por ejemplo: abono inicial" value={nota} onChange={(event) => setNota(event.target.value)} /></label>
  </Marco>
}
export const FormAbono = (props: Props<Invoice>) => <Ventana {...props} nombre="Registrar abono" ancho={480} llena={false}>{(dato, api) => <CuerpoAbono invoice={dato} api={api} />}</Ventana>

// ─── Compra (reponer) ──────────────────────────────────────────────────
function CuerpoCompra({ inicial, api }: { inicial: PurchaseDraft; api: Api }) {
  const p = usePanel()
  const { vendibles } = p.r
  const c = useMemo(() => cuentas(p.data), [p.data])
  const [d, setD] = useState(inicial)
  const poner = (cambio: Partial<PurchaseDraft>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const product = vendibles.find((item) => claveProducto(item) === d.clave)
  const total = Math.round(Number(d.quantity || 0)) * toCents(d.unitCost)
  const fondo = (fund: Fund): [Fund, string, ReactNode] => { const hay = fund === 'capital' ? c.capitalDisponible : c.dineroReinvertir; return [fund, FUND_LABEL[fund], <>Hay {dinero(hay)}{total > 0 && <>, después quedan <b className={hay - total < 0 ? 'alerta-texto' : ''}>{dinero(hay - total)}</b></>}</>] }
  return <Marco api={api} titulo="Registrar compra" detalle="Se suma a la existencia con su propio costo. Al vender, sale primero lo más viejo." boton="Registrar compra"
    alEnviar={api.enviar(async () => { if (!product) throw new Error('Escoge el producto que compraste.'); const result = await recordPurchase({ data: { productId: product.id, optionId: product.optionId, quantity: Math.round(Number(d.quantity)), unitCost: toCents(d.unitCost), fund: d.fund, notes: d.notes } }); return { titulo: 'Compra registrada', texto: `${dinero(result.total)}${result.fund === 'reinversion' ? ' con el dinero para reinvertir' : ''}` } }, 'No pudimos registrar la compra.')}
    pie={total > 0 && <p className="pie-total"><span>Total{product && product.price > 0 && toCents(d.unitCost) > 0 && <small>Ganas {dinero(product.price - toCents(d.unitCost))} por cada una</small>}</span><strong className="cifra">{dinero(total)}</strong></p>}>
    <ElegirProducto valor={d.clave} alCambiar={(next) => poner({ clave: claveProducto(next), unitCost: next.cost ? String(next.cost / 100) : '' })} />
    <div className="campos-2">
      <label className="campo"><span>Cuántas compraste</span><input required type="number" inputMode="numeric" min={1} value={d.quantity} autoFocus={!!product} onChange={(event) => poner({ quantity: event.target.value })} />{product && Number(d.quantity) > 0 && <em>Quedarás con {product.stock + Math.round(Number(d.quantity))}.</em>}</label>
      <CampoDinero titulo="Costo de cada una" requerido valor={d.unitCost} alCambiar={(unitCost) => poner({ unitCost })} />
    </div>
    <Opciones titulo="¿Con qué dinero?" valor={d.fund} alCambiar={(fund) => poner({ fund })} opciones={[fondo('capital'), fondo('reinversion')]} />
    <label className="campo"><span>Notas <small>(opcional)</small></span><input value={d.notes} onChange={(event) => poner({ notes: event.target.value })} placeholder="Por ejemplo: proveedor o número de factura" /></label>
  </Marco>
}
export const FormCompra = (props: Props<PurchaseDraft>) => <Ventana {...props} nombre="Registrar compra" ancho={560}>{(dato, api) => <CuerpoCompra inicial={dato} api={api} />}</Ventana>

// ─── Venta por fuera ───────────────────────────────────────────────────
function CuerpoVenta({ inicial, api }: { inicial: SaleDraft; api: Api }) {
  const p = usePanel()
  const { vendibles } = p.r
  const elegido = (line: SaleLine) => vendibles.find((item) => claveProducto(item) === line.clave)
  const [d, setD] = useState(inicial)
  const poner = (cambio: Partial<SaleDraft>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const total = d.lines.reduce((sum, line) => sum + Math.round(Number(line.quantity || 0)) * toCents(line.price), 0)
  return <Marco api={api} titulo="Registrar venta" detalle="Lo que vendiste en persona o por WhatsApp. Baja del inventario y crea su pedido y su factura." boton="Registrar venta"
    alEnviar={api.enviar(async () => { if (d.lines.some((line) => !elegido(line))) throw new Error(d.lines.length > 1 ? 'Hay un producto sin escoger. Escógelo o quítalo de la venta.' : 'Escoge el producto que vendiste.'); const result = await recordManualSale({ data: { customerName: d.customerName, phone: d.phone, notes: d.notes, paid: d.paid, items: d.lines.map((line) => ({ productId: elegido(line)!.id, optionId: elegido(line)!.optionId, quantity: Math.round(Number(line.quantity || 0)), price: toCents(line.price) })) } }); return { titulo: `Venta registrada por ${dinero(result.total)}`, texto: `Pedido ${result.orderNumber}. Ya bajó del inventario.` } }, 'No pudimos registrar la venta.')}
    pie={<p className="pie-total"><span>Total de la venta</span><strong className="cifra">{dinero(total)}</strong></p>}>
    <div className="lineas">{d.lines.map((line, index) => {
      const product = elegido(line)
      const cambiar = (patch: Partial<SaleLine>) => poner({ lines: d.lines.map((item, i) => i === index ? { ...item, ...patch } : item) })
      const monto = Math.round(Number(line.quantity || 0)) * toCents(line.price)
      return <div className="linea" key={index}>
        <ElegirProducto paraVender titulo={d.lines.length > 1 ? `Producto ${index + 1}` : 'Producto'} valor={line.clave} usados={d.lines.map((item) => item.clave)} alCambiar={(next) => cambiar({ clave: claveProducto(next), quantity: '1', price: String(next.price / 100) })} />
        {product && <div className="campo"><span>Cantidad</span><Cantidad valor={Number(line.quantity) || 1} max={product.stock} alCambiar={(quantity) => cambiar({ quantity: String(quantity) })} /></div>}
        {product && <CampoDinero titulo="Precio de cada una" requerido valor={line.price} alCambiar={(price) => cambiar({ price })} />}
        {(d.lines.length > 1 || (product && monto > 0)) && <p><span>{product && monto > 0 && <>Suma <b className="cifra">{dinero(monto)}</b>{toCents(line.price) < product.price && <>. En la tienda cuesta {dinero(product.price)}</>}</>}</span>{d.lines.length > 1 && <button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => poner({ lines: d.lines.filter((_, i) => i !== index) })}><Trash2 size={16} aria-hidden="true" />Quitar</button>}</p>}
      </div>
    })}
      <button type="button" className="btn btn-2 btn-ancho" onClick={() => poner({ lines: [...d.lines, { clave: '', quantity: '1', price: '' }] })}><Plus size={18} aria-hidden="true" />Agregar otro producto</button></div>
    <Opciones titulo="¿Ya te pagaron?" valor={d.paid ? 'si' : 'no'} alCambiar={(valor) => poner({ paid: valor === 'si' })} opciones={[['si', 'Sí, está pagado', 'Se registra el cobro completo'], ['no', 'No, queda pendiente', 'Sale en Cobros, por cobrar']]} />
    <div className="campos-2">
      <CampoClienta valor={d.customerName} alCambiar={(customerName, guardada) => poner({ customerName, ...(guardada ? { phone: guardada.phone } : {}) })} />
      <label className="campo"><span>Teléfono <small>(opcional)</small></span><input type="tel" inputMode="tel" autoComplete="off" value={d.phone} onChange={(event) => poner({ phone: event.target.value })} /></label>
    </div>
    <label className="campo"><span>Nota <small>(opcional)</small></span><input value={d.notes} onChange={(event) => poner({ notes: event.target.value })} placeholder="Por ejemplo: venta en una feria" /></label>
  </Marco>
}
export const FormVenta = (props: Props<SaleDraft>) => <Ventana {...props} nombre="Registrar venta" ancho={620}>{(dato, api) => <CuerpoVenta inicial={dato} api={api} />}</Ventana>

// ─── Gasto ─────────────────────────────────────────────────────────────
function CuerpoGasto({ inicial, api }: { inicial: ExpenseDraft; api: Api }) {
  const [d, setD] = useState(inicial)
  const poner = (cambio: Partial<ExpenseDraft>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  return <Marco api={api} titulo="Registrar gasto" boton="Registrar gasto" alEnviar={api.enviar(async () => { await recordExpense({ data: { type: d.type, description: d.description, amount: toCents(d.amount) } }); return { titulo: 'Gasto registrado', texto: dinero(toCents(d.amount)) } }, 'No pudimos registrar el gasto.')}>
    <Opciones titulo="Qué gasto es" valor={d.type} alCambiar={(type) => poner({ type })} opciones={[['negocio', 'Del negocio', 'Sale del dinero del negocio'], ['personal', 'Personal o retiro', 'Sale de lo que puedes retirar']]} />
    <label className="campo"><span>En qué se gastó</span><input required value={d.description} onChange={(event) => poner({ description: event.target.value })} placeholder={d.type === 'negocio' ? 'Por ejemplo: empaques o transporte' : 'Por ejemplo: retiro de la semana'} /></label>
    <CampoDinero titulo="Monto" requerido valor={d.amount} alCambiar={(amount) => poner({ amount })} />
  </Marco>
}
export const FormGasto = (props: Props<ExpenseDraft>) => <Ventana {...props} nombre="Registrar gasto" ancho={480} llena={false}>{(dato, api) => <CuerpoGasto inicial={dato} api={api} />}</Ventana>
