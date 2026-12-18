// Formularios del panel. Todos se abren en una ventana (en el teléfono, a
// pantalla completa), avisan si se cierran con cambios sin guardar y enseñan el
// error ahí mismo, sin perder lo escrito. Lo que envían al servidor es lo de siempre.
import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { AlertTriangle, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { compressImage } from '@/lib/image'
import { recordExpense, recordManualSale, recordPurchase, registerPayment, saveAppointmentAdmin, saveCustomer, saveProduct } from '@/lib/store'
import { Capa, CapaCabeza, Foto, Girando, IconoProducto, IconoServicio, fotoDeRespaldo, type Aviso } from '../ui'
import { FUND_LABEL, PERK_PRESETS, cuentas, cuantos, daysText, diaLargo, dinero, duracion, errorText, masDiasIso, niceTime, parteDia, saldoDe, toCents, usePanel, type AppointmentDraft, type CustomerDraft, type ExpenseDraft, type Fund, type Invoice, type ProductDraft, type PurchaseDraft, type SaleDraft, type SaleLine } from './comun'
import { Candado, Segmentos } from './piezas'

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

function Fotos({ fotos, tipo, alCambiar, alSubir, subiendo }: { fotos: string[]; tipo: string; alCambiar: (fotos: string[]) => void; alSubir: (archivos: File[]) => void; subiendo: number }) {
  const [lleva, setLleva] = useState<number | null>(null)
  const [encima, setEncima] = useState(false)
  const [enlace, setEnlace] = useState('')
  const mover = (de: number, a: number) => { if (de === a) return; const nuevas = [...fotos]; const [foto] = nuevas.splice(de, 1); nuevas.splice(a, 0, foto); alCambiar(nuevas) }
  const agregarEnlace = () => { const url = enlace.trim(); if (!url) return; if (!fotos.includes(url) && fotos.length < MAX_FOTOS) alCambiar([...fotos, url]); setEnlace('') }
  return <section className="fotos" data-encima={encima}
    onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setEncima(true) } }} onDragLeave={() => setEncima(false)}
    onDrop={(event) => { if (!event.dataTransfer.files.length) return; event.preventDefault(); setEncima(false); alSubir(Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith('image/'))) }}>
    <h3>Fotos <small>{fotos.length} de {MAX_FOTOS}</small></h3>
    <ul data-tipo={tipo}>
      {fotos.map((url, index) => <li key={url} data-principal={index === 0} data-lleva={lleva === index} draggable onDragStart={(event) => { setLleva(index); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setLleva(null)} onDragOver={(event) => { if (lleva !== null) event.preventDefault() }} onDrop={(event) => { if (lleva !== null) { event.preventDefault(); event.stopPropagation(); mover(lleva, index); setLleva(null) } }}>
        <img src={url} alt={`Foto ${index + 1}`} width={160} height={160} draggable={false} onError={fotoDeRespaldo} />
        {index === 0 ? <span>Principal</span> : <button type="button" onClick={() => mover(index, 0)}>Hacer principal</button>}
        <button type="button" className="fotos-quitar" aria-label={`Quitar la foto ${index + 1}`} onClick={() => alCambiar(fotos.filter((foto) => foto !== url))}><X size={17} aria-hidden="true" /></button>
      </li>)}
      {Array.from({ length: subiendo }, (_, i) => <li key={`sube${i}`} className="fotos-subiendo"><Girando /><span>Subiendo…</span></li>)}
      {fotos.length + subiendo < MAX_FOTOS && <li className="fotos-nueva"><label><ImagePlus size={26} aria-hidden="true" /><span>{fotos.length ? 'Agregar' : 'Agregar fotos'}</span><input className="solo-lector" multiple disabled={subiendo > 0} type="file" accept="image/*" onChange={(event) => { if (event.target.files?.length) alSubir(Array.from(event.target.files)); event.target.value = '' }} /></label></li>}
    </ul>
    <p className="campo-nota">{fotos.length > 1 ? 'La primera es la principal. En la computadora puedes arrastrarlas para ordenarlas.' : 'La primera es la que sale en la tienda. Puedes elegir varias a la vez.'}</p>
    <details className="desplegar"><summary>O pegar el enlace de una foto</summary><div className="pegar"><input className="entrada" type="url" aria-label="Enlace de la foto" placeholder="https://…" value={enlace} onChange={(event) => setEnlace(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); agregarEnlace() } }} /><button type="button" className="btn btn-2" onClick={agregarEnlace}>Agregar</button></div></details>
  </section>
}

function Interruptor({ activo, alCambiar, titulo, nota }: { activo: boolean; alCambiar: (activo: boolean) => void; titulo: string; nota: string }) {
  return <label className="interruptor interruptor-campo"><span><strong>{titulo}</strong><small>{nota}</small></span><input type="checkbox" role="switch" className="solo-lector" checked={activo} onChange={(event) => alCambiar(event.target.checked)} /><i aria-hidden="true" /></label>
}

/** Así se verá en la tienda mientras se edita (solo en pantallas grandes). */
function Muestra({ kind, nombre, precio, antes, foto, retoque, minutos }: { kind: string; nombre: string; precio: number; antes: number; foto: string; retoque: number; minutos: number }) {
  const servicio = kind === 'servicio'
  return <aside className="muestra" data-tipo={kind} aria-hidden="true">
    <p>Así se verá en la tienda</p>
    <div><span className="muestra-foto"><Foto src={foto} alt="" sizes="240px" /></span>
      <strong>{nombre || (servicio ? 'Nombre del servicio' : 'Nombre del producto')}</strong>
      {servicio && <span>{duracion(minutos || 0)}{retoque > 0 && `, retoque gratis ${daysText(retoque)}`}</span>}
      <b>{precio > 0 ? <>{dinero(precio)}{antes > precio && <s>{dinero(antes)}</s>}</> : 'Precio a consultar'}</b></div>
  </aside>
}

function CuerpoArticulo({ inicial, api, alCrearProducto }: { inicial: ProductDraft; api: Api; alCrearProducto: (id: number) => void }) {
  const p = usePanel()
  const { can, demo, data } = p
  const aPesos = (centavos: number) => (centavos ? String(centavos / 100) : '')
  const [d, setD] = useState({ ...inicial, precio: inicial.id ? String(inicial.price / 100) : '', antes: aPesos(inicial.originalPrice), unidades: String(inicial.stock), minutos: String(inicial.durationMinutes), fotos: [inicial.image, ...inicial.images].filter(Boolean) })
  const [subiendo, setSubiendo] = useState(0)
  const fotosRef = useRef(d.fotos); fotosRef.current = d.fotos
  const poner = (cambio: Partial<typeof d>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const servicio = d.kind === 'servicio'
  const lista = useId()
  const categorias = useMemo(() => Array.from(new Set(data.products.filter((product) => product.kind === d.kind).map((product) => product.category))), [data, d.kind])
  const nuevoPorLotes = !servicio && !d.id && can('lotes')
  const subir = async (archivos: File[]) => {
    const caben = archivos.slice(0, MAX_FOTOS - fotosRef.current.length)
    api.setError(caben.length < archivos.length ? `Máximo ${MAX_FOTOS} fotos por artículo: se suben las primeras ${caben.length}.` : '')
    setSubiendo(caben.length)
    try { for (const archivo of caben) { const url = await subirFoto(archivo); poner({ fotos: [...fotosRef.current, url] }); fotosRef.current = [...fotosRef.current, url]; setSubiendo((n) => n - 1) } }
    catch (caught) { api.setError(errorText(caught, 'No pudimos subir una de las fotos.')) }
    finally { setSubiendo(0) }
  }
  const guardar = api.enviar(async () => {
    const { precio, antes, unidades, minutos, fotos, ...resto } = d
    const id = await saveProduct({ data: { ...resto, image: fotos[0] ?? '', images: fotos.slice(1), price: toCents(precio), originalPrice: toCents(antes), stock: Number(unidades), durationMinutes: Number(minutos), guaranteeDays: Math.max(0, Math.round(Number(d.guaranteeDays) || 0)) } })
    // Un producto nuevo empieza en 0: se abre «Reponer» para registrar cuántas
    // unidades compraste y a cuánto.
    if (nuevoPorLotes) { alCrearProducto(Number(id)); return { titulo: 'Producto creado', texto: 'Ahora registra cuántas compraste y a cuánto.' } }
    return { titulo: d.id ? 'Cambios guardados' : servicio ? 'Servicio creado' : 'Producto creado' }
  }, 'No pudimos guardar el artículo.')
  const precio = toCents(d.precio); const antes = toCents(d.antes)

  return <Marco api={api} titulo={`${d.id ? 'Editar' : 'Nuevo'} ${servicio ? 'servicio' : 'producto'}`} boton={d.id ? 'Guardar cambios' : servicio ? 'Crear servicio' : 'Crear producto'} apagado={subiendo > 0} alEnviar={guardar}>
    <div className="articulo">
      <div className="formulario">
        <Segmentos nombre="Tipo" valor={d.kind} alCambiar={(kind) => poner({ kind })} opciones={[['servicio', <><IconoServicio size={20} />Servicio</>], ['producto', <><IconoProducto size={20} />Producto</>]]} />
        <Fotos fotos={d.fotos} tipo={d.kind} alCambiar={(fotos) => poner({ fotos })} alSubir={subir} subiendo={subiendo} />
        <label className="campo"><span>Nombre</span><input required value={d.name} onChange={(event) => poner({ name: event.target.value })} /></label>
        <label className="campo"><span>Categoría</span><input required list={lista} placeholder={servicio ? 'Cejas, Pestañas…' : 'Jabones, Mantequillas…'} value={d.category} onChange={(event) => poner({ category: event.target.value })} /><datalist id={lista}>{categorias.map((categoria) => <option key={categoria} value={categoria} />)}</datalist></label>
        {categorias.length > 0 && !categorias.includes(d.category) && <div className="rapidos" role="group" aria-label="Categorías que ya usas">{categorias.slice(0, 8).map((categoria) => <button key={categoria} type="button" onClick={() => poner({ category: categoria })}>{categoria}</button>)}</div>}
        <label className="campo"><span>Descripción</span><textarea required rows={4} value={d.description} onChange={(event) => poner({ description: event.target.value })} /></label>
        <div className="campos-2">
          <CampoDinero titulo="Precio" requerido valor={d.precio} alCambiar={(valor) => poner({ precio: valor })} nota="Con 0 sale «Precio a consultar»." />
          <CampoDinero titulo="Precio de antes" opcional valor={d.antes} alCambiar={(valor) => poner({ antes: valor })} nota={antes > 0 && antes <= precio ? 'Tiene que ser mayor que el precio para que salga tachado.' : 'Sale tachado, como oferta.'} />
        </div>
        {servicio
          ? <div className="campo"><label htmlFor={`${lista}-min`} className="campo-titulo">Duración en minutos</label><input id={`${lista}-min`} required type="number" inputMode="numeric" min={5} step={5} value={d.minutos} onChange={(event) => poner({ minutos: event.target.value })} /><div className="rapidos" role="group" aria-label="Duraciones comunes">{[30, 45, 60, 90, 120].map((min) => <button key={min} type="button" aria-pressed={Number(d.minutos) === min} onClick={() => poner({ minutos: String(min) })}>{duracion(min)}</button>)}</div></div>
          : can('existencia') && (nuevoPorLotes
            ? <p className="aviso-suave">Un producto nuevo empieza en 0. Al guardarlo se abre «Registrar compra» para poner cuántas compraste y a cuánto.</p>
            : <label className="campo"><span>Unidades en existencia</span><input required type="number" inputMode="numeric" min={0} value={d.unidades} onChange={(event) => poner({ unidades: event.target.value })} /><em>{can('lotes') ? 'Para sumar unidades usa «Reponer» (así queda lo que costaron). Cambia este número solo para corregir.' : 'Pon cuántas unidades tienes. Baja solo cada vez que vendes; cámbialo cuando recibas más.'}</em></label>)}
        {can('retoque') ? <div className="campo">
          <label htmlFor={`${lista}-ret`} className="campo-titulo">{servicio ? 'Retoque gratis después de la cita' : 'Días para cambio después de recibirlo'}</label>
          <div className="rapidos" role="group" aria-label="Días">{(PERK_PRESETS[d.kind] ?? PERK_PRESETS.producto).map((days) => <button key={days} type="button" aria-pressed={Number(d.guaranteeDays || 0) === days} onClick={() => poner({ guaranteeDays: days })}>{days ? daysText(days) : servicio ? 'Sin retoque' : 'Sin cambio'}</button>)}</div>
          <span className="otro-numero"><label htmlFor={`${lista}-ret`}>Otro número de días</label><input id={`${lista}-ret`} type="number" inputMode="numeric" min={0} max={365} value={d.guaranteeDays || 0} onChange={(event) => poner({ guaranteeDays: Number(event.target.value) })} /></span>
          <em>Sale en la tienda, en «Mis citas y pedidos» y en la factura. Las condiciones se cambian en Textos de la web, Retoque y cambios.</em>
        </div> : demo && <Candado funcion="retoque" texto="Retoque gratis y días para cambio" />}
        <Interruptor activo={d.active} alCambiar={(active) => poner({ active })} titulo="Visible en la tienda" nota="Apágalo para esconderlo sin borrarlo." />
        <Interruptor activo={d.featured} alCambiar={(featured) => poner({ featured })} titulo="Destacado" nota="Sale de primero en la tienda." />
      </div>
      <Muestra kind={d.kind} nombre={d.name} precio={precio} antes={antes} foto={d.fotos[0] ?? ''} retoque={can('retoque') ? Number(d.guaranteeDays) : 0} minutos={Number(d.minutos)} />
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
  const { goods } = p.r
  const c = useMemo(() => cuentas(p.data), [p.data])
  const [d, setD] = useState(inicial)
  const poner = (cambio: Partial<PurchaseDraft>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const product = goods.find((item) => String(item.id) === d.productId)
  const total = Math.round(Number(d.quantity || 0)) * toCents(d.unitCost)
  const fondo = (fund: Fund): [Fund, string, ReactNode] => { const hay = fund === 'capital' ? c.capitalDisponible : c.dineroReinvertir; return [fund, FUND_LABEL[fund], <>Hay {dinero(hay)}{total > 0 && <>, después quedan <b className={hay - total < 0 ? 'alerta-texto' : ''}>{dinero(hay - total)}</b></>}</>] }
  return <Marco api={api} titulo="Registrar compra" detalle="Se suma a la existencia con su propio costo. Al vender, sale primero lo más viejo." boton="Registrar compra" apagado={!d.productId}
    alEnviar={api.enviar(async () => { const result = await recordPurchase({ data: { productId: Number(d.productId), quantity: Math.round(Number(d.quantity)), unitCost: toCents(d.unitCost), fund: d.fund, notes: d.notes } }); return { titulo: 'Compra registrada', texto: `${dinero(result.total)}${result.fund === 'reinversion' ? ' con el dinero para reinvertir' : ''}` } }, 'No pudimos registrar la compra.')}
    pie={total > 0 && <p className="pie-total"><span>Total{product && product.price > 0 && toCents(d.unitCost) > 0 && <small>Ganas {dinero(product.price - toCents(d.unitCost))} por cada una</small>}</span><strong className="cifra">{dinero(total)}</strong></p>}>
    <label className="campo"><span>Producto</span><select required value={d.productId} onChange={(event) => { const next = goods.find((item) => String(item.id) === event.target.value); poner({ productId: event.target.value, unitCost: next?.cost ? String(next.cost / 100) : d.unitCost }) }}><option value="" disabled>Elige un producto</option>{[...goods].sort((a, b) => a.name.localeCompare(b.name)).map((item) => <option key={item.id} value={item.id}>{item.name} (hay {item.stock})</option>)}</select></label>
    <div className="campos-2">
      <label className="campo"><span>Cuántas compraste</span><input required type="number" inputMode="numeric" min={1} value={d.quantity} autoFocus={!!d.productId} onChange={(event) => poner({ quantity: event.target.value })} />{product && Number(d.quantity) > 0 && <em>Quedarás con {product.stock + Math.round(Number(d.quantity))}.</em>}</label>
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
  const goods = useMemo(() => [...p.r.goods].sort((a, b) => a.name.localeCompare(b.name)), [p.r])
  const [d, setD] = useState(inicial)
  const poner = (cambio: Partial<SaleDraft>) => { api.cambio(); setD((antes) => ({ ...antes, ...cambio })) }
  const total = d.lines.reduce((sum, line) => sum + Math.round(Number(line.quantity || 0)) * toCents(line.price), 0)
  return <Marco api={api} titulo="Registrar venta" detalle="Lo que vendiste en persona o por WhatsApp. Baja del inventario y crea su pedido y su factura." boton="Registrar venta"
    alEnviar={api.enviar(async () => { const result = await recordManualSale({ data: { customerName: d.customerName, phone: d.phone, notes: d.notes, paid: d.paid, items: d.lines.map((line) => ({ productId: Number(line.productId), quantity: Math.round(Number(line.quantity || 0)), price: toCents(line.price) })) } }); return { titulo: `Venta registrada por ${dinero(result.total)}`, texto: `Pedido ${result.orderNumber}. Ya bajó del inventario.` } }, 'No pudimos registrar la venta.')}
    pie={<p className="pie-total"><span>Total de la venta</span><strong className="cifra">{dinero(total)}</strong></p>}>
    <div className="lineas">{d.lines.map((line, index) => {
      const product = goods.find((item) => String(item.id) === line.productId)
      const cambiar = (patch: Partial<SaleLine>) => poner({ lines: d.lines.map((item, i) => i === index ? { ...item, ...patch } : item) })
      const monto = Math.round(Number(line.quantity || 0)) * toCents(line.price)
      return <div className="linea" key={index}>
        <label className="campo"><span>Producto{d.lines.length > 1 && ` ${index + 1}`}</span><select required value={line.productId} onChange={(event) => { const next = goods.find((item) => String(item.id) === event.target.value); cambiar({ productId: event.target.value, price: next ? String(next.price / 100) : line.price }) }}><option value="" disabled>Elige un producto</option>{goods.map((item) => <option key={item.id} value={item.id} disabled={item.stock <= 0}>{item.name} ({item.stock > 0 ? `hay ${item.stock}` : 'agotado'})</option>)}</select></label>
        <label className="campo"><span>Cantidad</span><input required type="number" inputMode="numeric" min={1} max={product?.stock || undefined} value={line.quantity} onChange={(event) => cambiar({ quantity: event.target.value })} /></label>
        <CampoDinero titulo="Precio de cada una" requerido valor={line.price} alCambiar={(price) => cambiar({ price })} />
        {(d.lines.length > 1 || (product && monto > 0)) && <p><span>{product && monto > 0 && <>Suma <b className="cifra">{dinero(monto)}</b>{toCents(line.price) < product.price && <>. En la tienda cuesta {dinero(product.price)}</>}</>}</span>{d.lines.length > 1 && <button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => poner({ lines: d.lines.filter((_, i) => i !== index) })}><Trash2 size={16} aria-hidden="true" />Quitar</button>}</p>}
      </div>
    })}
      <button type="button" className="btn btn-2 btn-ancho" onClick={() => poner({ lines: [...d.lines, { productId: '', quantity: '1', price: '' }] })}><Plus size={18} aria-hidden="true" />Agregar otro producto</button></div>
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
