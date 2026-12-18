// Papelera: lo que se eliminó, con los días que faltan para que se borre solo.
// Cada cosa se puede restaurar o borrar ya. Las fotos que ya no se usan solo se
// muestran: se borran solas al vencer su plazo.
import { useState } from 'react'
import { Camera, ReceiptText, RotateCcw, Trash2, Users } from 'lucide-react'
import { IconoProducto, IconoServicio } from '../ui'
import { cuantos, dinero, niceDate, telefono, usePanel, type TrashKind } from './comun'
import { Cabecera, Filtros, Mini, Nada } from './piezas'

const Plazo = ({ dias }: { dias: number }) => <span className="estado" data-tono={dias <= 5 ? 'peligro' : 'espera'}>{dias === 0 ? 'Se borra hoy' : `Se borra en ${cuantos(dias, 'día', 'días')}`}</span>

export function Papelera({ alRestaurar, alBorrar }: { alRestaurar: (kind: TrashKind, id: number) => Promise<void>; alBorrar: (kind: TrashKind, id: number, nombre: string) => Promise<void> }) {
  const { data: { trash } } = usePanel()
  type Fila = { clave: string; grupo: string; kind?: TrashKind; id: number; titulo: string; detalle: string; nombre: string; dias: number; icono: React.ReactNode }
  const filas: Fila[] = [
    ...trash.products.map((x): Fila => ({ clave: `p${x.id}`, grupo: 'articulos', kind: 'product', id: x.id, titulo: x.name, detalle: `${x.kind === 'servicio' ? 'Servicio' : 'Producto'} de ${x.category}`, nombre: `«${x.name}»`, dias: x.daysLeft, icono: <Mini product={x} /> })),
    ...trash.appointments.map((x): Fila => ({ clave: `c${x.id}`, grupo: 'citas', kind: 'appointment', id: x.id, titulo: `Cita de ${x.customerName}`, detalle: `${x.serviceName}, ${niceDate(x.date)}`, nombre: `la cita ${x.appointmentNumber}`, dias: x.daysLeft, icono: <span className="mini-icono"><IconoServicio /></span> })),
    ...trash.orders.map((x): Fila => ({ clave: `o${x.id}`, grupo: 'pedidos', kind: 'order', id: x.id, titulo: `Pedido de ${x.customerName}`, detalle: `${x.orderNumber}, ${dinero(x.total)}`, nombre: `el pedido ${x.orderNumber}`, dias: x.daysLeft, icono: <span className="mini-icono"><IconoProducto /></span> })),
    ...trash.invoices.map((x): Fila => ({ clave: `f${x.id}`, grupo: 'facturas', kind: 'invoice', id: x.id, titulo: `Factura de ${x.customerName}`, detalle: `${x.folio}, ${dinero(x.total)}${x.paid > 0 ? `, abonado ${dinero(x.paid)}` : ''}`, nombre: `la factura ${x.folio} y sus abonos`, dias: x.daysLeft, icono: <span className="mini-icono"><ReceiptText size={21} aria-hidden="true" /></span> })),
    ...trash.customers.map((x): Fila => ({ clave: `u${x.id}`, grupo: 'clientas', kind: 'customer', id: x.id, titulo: x.name, detalle: telefono(x.phone) || 'Clienta', nombre: `a ${x.name}`, dias: x.daysLeft, icono: <span className="mini-icono"><Users size={21} aria-hidden="true" /></span> })),
    ...trash.images.map((x): Fila => ({ clave: `i${x.id}`, grupo: 'fotos', id: x.id, titulo: x.path.split('/').pop() ?? 'Foto', detalle: x.reason || 'Imagen reemplazada', nombre: '', dias: x.daysLeft, icono: <Mini product={{ image: x.url, kind: 'producto' }} /> })),
  ]
  const [grupo, setGrupo] = useState('')
  const [ocupada, setOcupada] = useState('')
  const hacer = async (clave: string, tarea: () => Promise<void>) => { setOcupada(clave); try { await tarea() } finally { setOcupada('') } }
  const opcion = (id: string, texto: string): [string, string, number] | false => { const n = filas.filter((fila) => fila.grupo === id).length; return n > 0 && [id, texto, n] }
  const vistas = filas.filter((fila) => !grupo || fila.grupo === grupo)
  return <>
    <Cabecera titulo="Papelera" detalle="Lo que está aquí se borra solo a los 30 días. Antes de eso puedes recuperarlo." />
    {filas.length > 0 && <Filtros nombre="Filtrar la papelera" valor={vistas.length ? grupo : ''} alCambiar={setGrupo} opciones={[['', 'Todo', filas.length], opcion('articulos', 'Artículos'), opcion('citas', 'Citas'), opcion('pedidos', 'Pedidos'), opcion('facturas', 'Facturas'), opcion('clientas', 'Clientas'), opcion('fotos', 'Fotos')]} />}
    {grupo === 'facturas' && <p className="aviso-suave">Al borrar una factura definitivamente se borran también sus recibos de abono.</p>}
    {grupo === 'fotos' && <p className="aviso-suave"><Camera size={16} aria-hidden="true" /> Estas fotos ya no se usan en ningún artículo. Se borran solas al vencer el plazo.</p>}
    {filas.length > 0 ? <div className="hoja"><ul className="filas">{(vistas.length ? vistas : filas).map((fila) => <li key={fila.clave} className="fila fila-papelera">
      {fila.icono}
      <div className="fila-quien"><strong>{fila.titulo}</strong><span>{fila.detalle}</span></div>
      <Plazo dias={fila.dias} />
      {fila.kind && <div className="fila-hacer">
        <button type="button" className="btn btn-2 btn-ch" disabled={ocupada === fila.clave} onClick={() => hacer(fila.clave, () => alRestaurar(fila.kind!, fila.id))}><RotateCcw size={17} aria-hidden="true" />Restaurar</button>
        <button type="button" className="btn btn-peligro-2 btn-ch" disabled={ocupada === fila.clave} onClick={() => hacer(fila.clave, () => alBorrar(fila.kind!, fila.id, fila.nombre))}><Trash2 size={17} aria-hidden="true" />Borrar ya</button>
      </div>}
    </li>)}</ul></div>
      : <Nada icono={<Trash2 size={36} strokeWidth={1.4} aria-hidden="true" />} titulo="La papelera está vacía" texto="Si borras algo por error, lo encontrarás aquí durante 30 días." />}
  </>
}
