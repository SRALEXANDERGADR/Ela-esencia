// Pedidos: en pantallas grandes, una fila por pedido con todo a la vista; en el
// teléfono cada fila se acomoda como una ficha, sin perder ningún dato.
import { useMemo, useState } from 'react'
import { Eye, MapPin, ReceiptText, ShoppingCart, Trash2, Wallet } from 'lucide-react'
import { IconoProducto } from '../ui'
import { ORDER_STATUSES, PAYMENT_STATUSES, coincide, cuantos, dinero, haceCuanto, mensajePedido, nombrePago, saldoDe, usePanel, waLink, type Order } from './comun'
import { BotonWa, BotonTitulo, BuscarEnLista, Cabecera, Estado, Filtros, Menu, Nada, NotaFactura, Orden, SelectEstado, usePaginas } from './piezas'

/** El paso que sigue para un pedido. */
export const PASO_PEDIDO: Record<string, { texto: string; estado: string }> = {
  Pendiente: { texto: 'Preparar', estado: 'Preparando' },
  Preparando: { texto: 'Ya se envió', estado: 'Enviado' },
  Enviado: { texto: 'Ya se entregó', estado: 'Entregado' },
}
const articulosDe = (order: Order) => { const [uno, ...resto] = order.items; return uno ? `${uno.quantity} × ${uno.name}${resto.length ? ` y ${resto.length} más` : ''}` : 'Sin artículos' }

export function FilaPedido({ order, corta = false }: { order: Order; corta?: boolean }) {
  const p = usePanel()
  const invoice = p.facturaDe('pedido', order.id)
  const wa = waLink(order.phone, mensajePedido(order))
  const paso = PASO_PEDIDO[order.status]
  const guardar = (estado: string, pago: string) => p.cambiarEstado('order', order, estado, pago)
  if (corta) return <li className="fila fila-pedido" data-corta="true">
    <div className="fila-quien"><button type="button" className="fila-abrir" onClick={() => p.verPedido(order)}>{order.customerName}</button><span>{articulosDe(order)}</span></div>
    <div className="fila-monto"><strong className="cifra">{dinero(order.total)}</strong><span>{haceCuanto(order.createdAt)}</span></div>
    <div className="fila-hacer">{paso ? <button type="button" className={`btn btn-ch ${order.status === 'Pendiente' ? 'btn-1' : 'btn-2'}`} onClick={() => guardar(paso.estado, order.paymentStatus)}>{paso.texto}</button> : <Estado valor={order.status} />}<BotonWa href={wa} nombre={order.customerName} /></div>
  </li>
  return <li className="fila fila-pedido" data-cerrada={order.status === 'Cancelado'}>
    <div className="fila-quien">
      <button type="button" className="fila-abrir" onClick={() => p.verPedido(order)}>{order.customerName}</button>
      <span>{haceCuanto(order.createdAt)}</span>
      <span className="fila-nota cifra">{order.orderNumber}</span>
    </div>
    <div className="fila-cosas">
      <ul>{order.items.slice(0, 3).map((line, index) => <li key={index}><b>{line.quantity} ×</b> {line.name}</li>)}{order.items.length > 3 && <li>y {order.items.length - 3} más</li>}</ul>
      {order.address && <span className="fila-nota"><MapPin size={14} aria-hidden="true" />{order.address}</span>}
    </div>
    <div className="fila-monto"><strong className="cifra">{dinero(order.total)}</strong><NotaFactura invoice={invoice} pago={order.paymentStatus} /></div>
    <div className="fila-hacer">
      <SelectEstado nombre={`Estado del pedido de ${order.customerName}`} valor={order.status} opciones={ORDER_STATUSES} alCambiar={(estado) => guardar(estado, order.paymentStatus)} />
      <SelectEstado nombre={`Pago del pedido de ${order.customerName}`} valor={order.paymentStatus} opciones={PAYMENT_STATUSES} texto={nombrePago} alCambiar={(pago) => guardar(order.status, pago)} />
      <BotonWa href={wa} nombre={order.customerName} />
      <Menu nombre={`Más acciones del pedido de ${order.customerName}`} acciones={[
        { texto: 'Ver el pedido', icono: <Eye size={18} />, alTocar: () => p.verPedido(order) },
        p.can('cobros') && !!invoice && invoice.status !== 'Cancelada' && saldoDe(invoice) > 0 && { texto: 'Registrar abono', icono: <Wallet size={18} />, alTocar: () => p.abonar(invoice) },
        p.can('cobros') && { texto: 'Ver la factura', icono: <ReceiptText size={18} />, apagada: !invoice, alTocar: () => invoice && p.verFactura(invoice) },
        { texto: p.can('papelera') ? 'Enviar a la papelera' : 'Borrar pedido', icono: <Trash2 size={18} />, peligro: true, alTocar: () => p.borrarRegistro('order', order) },
      ]} />
    </div>
  </li>
}

const pasa = (order: Order, filtro: string) => filtro === 'abiertos' ? order.status === 'Pendiente' || order.status === 'Preparando'
  : filtro === 'enviados' ? order.status === 'Enviado' || order.status === 'Entregado'
    : filtro === 'cancelados' ? order.status === 'Cancelado'
      : filtro === 'sinpagar' ? order.paymentStatus !== 'Pagado' && order.status !== 'Cancelado' : true

export function Pedidos({ filtroInicial }: { filtroInicial: string }) {
  const p = usePanel()
  const [filtro, setFiltro] = useState(filtroInicial)
  const [busca, setBusca] = useState('')
  const [orden, setOrden] = useState('nuevos')
  const pedidos = useMemo(() => {
    const rows = p.data.orders.filter((order) => pasa(order, filtro) && coincide(busca, order.orderNumber, order.customerName, order.phone, ...order.items.map((item) => item.name)))
    if (orden === 'viejos') return [...rows].reverse()
    if (orden === 'mayor') return [...rows].sort((a, b) => b.total - a.total)
    return rows
  }, [p.data, busca, filtro, orden])
  const { trozo, control, tope } = usePaginas(pedidos, filtro + busca + orden, 12)
  const abiertos = p.r.openOrders.length
  return <>
    <Cabecera titulo="Pedidos" detalle={abiertos ? `${cuantos(abiertos, 'pedido', 'pedidos')} por atender.` : 'No hay pedidos por atender.'}>
      {p.can('ventaFuera') && <BotonTitulo icono={<ShoppingCart size={19} aria-hidden="true" />} texto="Registrar venta" corto="Venta" apagado={!p.r.goods.some((product) => product.stock > 0)} alTocar={() => p.vender()} />}
    </Cabecera>
    <div className="herramientas tope" ref={tope}>
      <Filtros nombre="Filtrar pedidos" valor={filtro} alCambiar={setFiltro} opciones={[['', 'Todos', p.data.orders.length], ['abiertos', 'Por atender', abiertos], ['sinpagar', 'Sin pagar', p.data.orders.filter((order) => pasa(order, 'sinpagar')).length], ['enviados', 'Enviados y entregados'], ['cancelados', 'Cancelados']]} />
      <div className="buscar-orden">
        <BuscarEnLista texto="Clienta, teléfono, número o producto" valor={busca} alCambiar={setBusca} />
        <Orden valor={orden} alCambiar={setOrden} opciones={[['nuevos', 'Más nuevos'], ['viejos', 'Más viejos'], ['mayor', 'Mayor total']]} />
      </div>
    </div>
    {pedidos.length > 0 && <div className="hoja">
      <div className="filas-cabeza fila-pedido" aria-hidden="true"><span>Clienta</span><span>Artículos</span><span>Total</span><span className="cabeza-estados"><span>Estado</span><span>Pago</span></span></div>
      <ul className="filas">{trozo.map((order) => <FilaPedido key={order.id} order={order} />)}</ul>
    </div>}
    {control}
    {!pedidos.length && <Nada icono={<IconoProducto size={40} />} titulo={busca ? 'Nada con esa búsqueda' : 'No hay pedidos aquí'} texto={busca ? 'Prueba con otro nombre, teléfono o número de pedido.' : 'Cuando alguien compre en la web, su pedido saldrá en esta lista.'}>{busca && <button type="button" className="btn btn-2" onClick={() => setBusca('')}>Borrar búsqueda</button>}</Nada>}
  </>
}
