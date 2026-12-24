// Ventanas de detalle: pedido, cita, factura, clienta y las compras de un producto.
import type { ReactNode } from 'react'
import { Ban, CalendarPlus, Check, Download, MapPin, Pencil, Share2, ShoppingBag, Sparkles, Trash2, Wallet } from 'lucide-react'
import { Capa, CapaCabeza, Girando, WhatsApp } from '../ui'
import { conceptoClaro, APPOINTMENT_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES, cuantos, daysText, diaLargo, dinero, mensajeCita, mensajePedido, niceDate, niceTime, nombreFactura, nombrePago, perkUntil, saldoDe, shortDate, telefono, useUltimo, usePanel, waLink, type Appointment, type Customer, type Invoice, type Order, type Product } from './comun'
import { BotonesDoc, Estado, EstadoFactura, Pagado, SelectEstado, useDocumento } from './piezas'
import { PASO_PEDIDO } from './Pedidos'
import { pasoCita } from './Citas'
import { historialDe, saludoWa } from './Clientes'
import { FilaLote } from './Finanzas'

function Contacto({ phone, email, address, wa, textoWa }: { phone: string; email: string; address?: string; wa: string; textoWa: string }) {
  return <section className="ficha-contacto">
    {phone && <a className="enlace" href={`tel:${phone}`}>{telefono(phone)}</a>}
    {email && <a className="enlace" href={`mailto:${email}`}>{email}</a>}
    {address && <p><MapPin size={17} aria-hidden="true" />{address}</p>}
    {wa && <a className="btn btn-wa btn-ancho" href={wa} target="_blank" rel="noreferrer"><WhatsApp size={20} />{textoWa}</a>}
  </section>
}

/** La factura dentro de una ventana: números, abonar, descargar, compartir y
 * la lista de abonos con sus recibos. */
function Factura({ invoice }: { invoice: Invoice | null }) {
  const p = usePanel()
  const { trabajando, hacer } = useDocumento()
  if (!p.can('cobros')) return null
  if (!invoice) return <p className="aviso-suave">Este registro no tiene factura.</p>
  const doc = p.docDe(invoice); const saldo = saldoDe(invoice); const activa = invoice.status !== 'Cancelada'; const abonos = p.abonosDe(invoice.id)
  return <section className="factura">
    <h3>Factura <span className="cifra">{invoice.folio}</span><EstadoFactura invoice={invoice} /></h3>
    <dl className="factura-cifras"><div><dt>Total</dt><dd>{dinero(invoice.total)}</dd></div><div><dt>Pagado</dt><dd>{dinero(invoice.paid)}</dd></div><div data-debe={activa && saldo > 0}><dt>Falta</dt><dd>{activa ? dinero(saldo) : nombreFactura(invoice.status)}</dd></div></dl>
    <Pagado invoice={invoice} />
    <div className="botones">{activa && saldo > 0 && <button type="button" className="btn btn-1 btn-ch" onClick={() => p.abonar(invoice)}><Wallet size={17} aria-hidden="true" />Registrar abono</button>}<BotonesDoc doc={doc} /></div>
    {abonos.length > 0 && <><h4>Abonos</h4><ul className="abonos">{abonos.map((payment) => <li key={payment.id}>
      <div><strong className="cifra">{dinero(payment.amount)}</strong><span>{payment.method}, {shortDate(payment.createdAt)}{payment.note && `. ${payment.note}`}</span></div>
      <button type="button" className="btn-icono" aria-label={`Descargar el recibo de ${dinero(payment.amount)}`} title="Descargar recibo" disabled={!!trabajando} onClick={() => hacer(`r${payment.id}`, (lib) => lib.downloadReceiptPdf(doc, payment))}>{trabajando === `r${payment.id}` ? <Girando /> : <Download size={19} aria-hidden="true" />}</button>
      <button type="button" className="btn-icono" aria-label={`Compartir el recibo de ${dinero(payment.amount)}`} title="Compartir recibo" disabled={!!trabajando} onClick={() => hacer(`s${payment.id}`, (lib) => lib.shareReceipt(doc, payment))}>{trabajando === `s${payment.id}` ? <Girando /> : <Share2 size={19} aria-hidden="true" />}</button>
    </li>)}</ul></>}
  </section>
}

const Delicado = ({ children }: { children: ReactNode }) => <div className="delicado">{children}</div>
const Renglon = ({ izq, der }: { izq: ReactNode; der: ReactNode }) => <div><dt>{izq}</dt><dd className="cifra">{der}</dd></div>

export function DetallePedido({ order, alCerrar }: { order: Order | null; alCerrar: () => void }) {
  const p = usePanel()
  const o = useUltimo(order)
  return <Capa abierta={!!order} alCerrar={alCerrar} lado="derecha" nombre="Detalle del pedido">{o && <>
    <CapaCabeza titulo={o.customerName} detalle={`Pedido ${o.orderNumber}, ${shortDate(o.createdAt)}`} alCerrar={alCerrar} />
    <div className="capa-cuerpo detalle">
      <div className="detalle-estados">
        <div className="campo"><span>Estado</span><SelectEstado nombre="Estado del pedido" valor={o.status} opciones={ORDER_STATUSES} alCambiar={(estado) => p.cambiarEstado('order', o, estado, o.paymentStatus)} /></div>
        <div className="campo"><span>Pago</span><SelectEstado nombre="Pago del pedido" valor={o.paymentStatus} opciones={PAYMENT_STATUSES} texto={nombrePago} alCambiar={(pago) => p.cambiarEstado('order', o, o.status, pago)} /></div>
        {PASO_PEDIDO[o.status] && <button type="button" className="btn btn-1 btn-ancho" onClick={() => p.cambiarEstado('order', o, PASO_PEDIDO[o.status].estado, o.paymentStatus)}><Check size={18} aria-hidden="true" />{PASO_PEDIDO[o.status].texto}</button>}
      </div>
      <dl className="renglones">{o.items.map((line, index) => <Renglon key={index} izq={<>{line.quantity} × {line.name}{p.can('retoque') && (line.guaranteeDays ?? 0) > 0 && <small><Sparkles size={14} aria-hidden="true" />{daysText(line.guaranteeDays ?? 0)} para cambio</small>}</>} der={dinero(line.price * line.quantity)} />)}<div className="renglones-total"><dt>Total</dt><dd className="cifra">{dinero(o.total)}</dd></div></dl>
      <Contacto phone={o.phone} email={o.email} address={o.address} wa={waLink(o.phone, mensajePedido(o))} textoWa="Escribirle por WhatsApp" />
      <Factura invoice={p.facturaDe('pedido', o.id)} />
      <Delicado><button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => p.borrarRegistro('order', o)}><Trash2 size={17} aria-hidden="true" />{p.can('papelera') ? 'Enviar pedido a la papelera' : 'Borrar pedido'}</button></Delicado>
    </div></>}
  </Capa>
}

export function DetalleCita({ item, alCerrar }: { item: Appointment | null; alCerrar: () => void }) {
  const p = usePanel()
  const c = useUltimo(item)
  const paso = c && pasoCita(c, p.r.today)
  return <Capa abierta={!!item} alCerrar={alCerrar} lado="derecha" nombre="Detalle de la cita">{c && <>
    <CapaCabeza titulo={c.customerName} detalle={`Cita ${c.appointmentNumber}`} alCerrar={alCerrar} />
    <div className="capa-cuerpo detalle">
      <div className="detalle-cita"><strong>{c.serviceName}</strong><span>{diaLargo(c.date)}, {niceTime(c.time)}</span>{p.can('retoque') && c.guaranteeDays > 0 && c.status !== 'Cancelada' && <span className="fila-nota"><Sparkles size={15} aria-hidden="true" />Retoque gratis hasta el {perkUntil(c.date, c.guaranteeDays)}</span>}<b className="cifra">{dinero(c.price)}</b></div>
      <div className="detalle-estados">
        <div className="campo"><span>Estado</span><SelectEstado nombre="Estado de la cita" valor={c.status} opciones={APPOINTMENT_STATUSES} alCambiar={(estado) => p.cambiarEstado('appointment', c, estado, c.paymentStatus)} /></div>
        <div className="campo"><span>Pago</span><SelectEstado nombre="Pago de la cita" valor={c.paymentStatus} opciones={PAYMENT_STATUSES} texto={nombrePago} alCambiar={(pago) => p.cambiarEstado('appointment', c, c.status, pago)} /></div>
        {paso && <button type="button" className="btn btn-1 btn-ancho" onClick={() => p.cambiarEstado('appointment', c, paso.estado, c.paymentStatus)}><Check size={18} aria-hidden="true" />{paso.texto === 'Confirmar' ? 'Confirmar la cita' : paso.texto}</button>}
      </div>
      {c.notes && <p className="aviso-suave"><b>Nota:</b> {c.notes}</p>}
      <Contacto phone={c.phone} email={c.email} wa={waLink(c.phone, mensajeCita(c))} textoWa={c.status === 'Pendiente' ? 'Confirmarle por WhatsApp' : 'Escribirle por WhatsApp'} />
      <Factura invoice={p.facturaDe('cita', c.id)} />
      <Delicado><button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => p.borrarRegistro('appointment', c)}><Trash2 size={17} aria-hidden="true" />{p.can('papelera') ? 'Enviar cita a la papelera' : 'Borrar cita'}</button></Delicado>
    </div></>}
  </Capa>
}

export function DetalleFactura({ invoice, alCerrar }: { invoice: Invoice | null; alCerrar: () => void }) {
  const p = usePanel()
  const f = useUltimo(invoice)
  const lineas = f ? p.docDe(f).lines : undefined
  return <Capa abierta={!!invoice} alCerrar={alCerrar} lado="derecha" nombre="Detalle de la factura">{f && <>
    <CapaCabeza titulo={f.customerName} detalle={conceptoClaro(f.concept)} alCerrar={alCerrar} />
    <div className="capa-cuerpo detalle">
      <Factura invoice={f} />
      {lineas && <dl className="renglones">{lineas.map((line, index) => <Renglon key={index} izq={`${line.quantity} × ${line.name}`} der={dinero(line.price * line.quantity)} />)}</dl>}
      <Delicado>
        {f.status !== 'Cancelada' && <button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => p.anularFactura(f)}><Ban size={17} aria-hidden="true" />Anular factura</button>}
        <button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => p.borrarFactura(f)}><Trash2 size={17} aria-hidden="true" />{p.can('papelera') ? 'Enviar a la papelera' : 'Borrar factura'}</button>
      </Delicado>
    </div></>}
  </Capa>
}

export function DetalleCliente({ customer, alCerrar }: { customer: Customer | null; alCerrar: () => void }) {
  const p = usePanel()
  const c = useUltimo(customer)
  const h = c && historialDe(p.data, c)
  return <Capa abierta={!!customer} alCerrar={alCerrar} lado="derecha" nombre="Historial de la clienta">{c && h && <>
    <CapaCabeza titulo={c.name} detalle={`Desde ${shortDate(c.createdAt)}`} alCerrar={alCerrar} />
    <div className="capa-cuerpo detalle">
      {h.debe > 0 && <p className="debe">Debe <strong className="cifra">{dinero(h.debe)}</strong></p>}
      {c.notes && <p className="aviso-suave">{c.notes}</p>}
      <Contacto phone={c.phone} email={c.email} address={c.address} wa={saludoWa(c)} textoWa="Escribirle por WhatsApp" />
      <div className="botones">{p.can('citas') && p.r.services.length > 0 && <button type="button" className="btn btn-2 btn-ch" onClick={() => p.nuevaCita({ name: c.name, phone: c.phone, email: c.email })}><CalendarPlus size={17} aria-hidden="true" />Agendar cita</button>}<button type="button" className="btn btn-2 btn-ch" onClick={() => p.editarCliente(c)}><Pencil size={16} aria-hidden="true" />Editar datos</button></div>
      {h.appointments.length > 0 && <section><h3>{cuantos(h.appointments.length, 'cita', 'citas')}</h3><ul className="historial">{h.appointments.map((item) => <li key={item.id}><button type="button" onClick={() => p.verCita(item)}><span><strong>{item.serviceName}</strong>{niceDate(item.date)}, {niceTime(item.time)}</span><Estado valor={item.status} /><b className="cifra">{dinero(item.price)}</b></button></li>)}</ul></section>}
      {h.orders.length > 0 && <section><h3>{cuantos(h.orders.length, 'pedido', 'pedidos')}</h3><ul className="historial">{h.orders.map((order) => <li key={order.id}><button type="button" onClick={() => p.verPedido(order)}><span><strong>{order.items.map((line) => `${line.quantity} × ${line.name}`).join(', ')}</strong>{shortDate(order.createdAt)}</span><Estado valor={order.status} /><b className="cifra">{dinero(order.total)}</b></button></li>)}</ul></section>}
      {!h.appointments.length && !h.orders.length && <p className="nota">Todavía no tiene citas ni pedidos.</p>}
      <Delicado><button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => p.borrarCliente(c)}><Trash2 size={17} aria-hidden="true" />{p.can('papelera') ? 'Enviar a la papelera' : 'Borrar clienta'}</button></Delicado>
    </div></>}
  </Capa>
}

export function DetalleCompras({ product, alCerrar }: { product: Product | null; alCerrar: () => void }) {
  const p = usePanel()
  const x = useUltimo(product)
  const lotes = x ? p.data.purchases.filter((lot) => lot.productId === x.id).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id) : []
  const proximo = lotes.find((lot) => lot.remainingQuantity > 0)
  return <Capa abierta={!!product} alCerrar={alCerrar} lado="derecha" nombre="Compras de este producto">{x && <>
    <CapaCabeza titulo={x.name} detalle="Compras registradas" alCerrar={alCerrar} />
    <div className="capa-cuerpo detalle">
      <p className="aviso-suave">{proximo && !x.options?.length ? <>La próxima venta sale a un costo de <b>{dinero(proximo.unitCost)}</b>, de la compra del {shortDate(proximo.createdAt)}. </> : ''}{x.options?.length ? 'Cada opción lleva sus propias compras. ' : ''}Cada venta sale primero de la compra más vieja que todavía tenga unidades.</p>
      <ul className="filas">{lotes.map((lot) => <FilaLote key={lot.id} lot={lot} conProducto={!!x.options?.length} />)}</ul>
    </div>
    <div className="capa-pie"><button type="button" className="btn btn-1 btn-ancho" onClick={() => p.reponer(x)}><ShoppingBag size={19} aria-hidden="true" />Reponer este producto</button></div></>}
  </Capa>
}
