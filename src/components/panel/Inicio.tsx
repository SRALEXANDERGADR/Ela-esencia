// Inicio: primero lo que hay que atender hoy; después, cómo va el negocio.
import { BellRing, CalendarPlus, ChevronRight, FileText, ShoppingBag, ShoppingCart, UserPlus } from 'lucide-react'
import { IconoProducto, IconoServicio } from '../ui'
import { claveProducto, mayuscula, cuantos, diaLargo, dinero, greeting, masDiasIso, niceDate, usePanel, type Appointment } from './comun'
import { FilaCita } from './Citas'
import { FilaPedido } from './Pedidos'
import { Cifras, GraficoCobros, Mini } from './piezas'

const porDia = (lista: Appointment[]) => { const grupos = new Map<string, Appointment[]>(); for (const item of lista) grupos.set(item.date, [...(grupos.get(item.date) ?? []), item]); return [...grupos] }

export function Inicio({ avisosListos }: { avisosListos: boolean }) {
  const p = usePanel()
  const { r, can } = p
  const luego = r.upcoming.filter((item) => item.date > r.today).slice(0, r.todayAppointments.length ? 3 : 5)
  const pendientes = [can('citas') && r.todayAppointments.length > 0 && cuantos(r.todayAppointments.length, 'cita', 'citas'), can('pedidos') && r.openOrders.length > 0 && cuantos(r.openOrders.length, 'pedido por atender', 'pedidos por atender')].filter(Boolean)
  const fecha = diaLargo(r.today)
  return <>
    <header className="cabecera"><h1>{greeting()}</h1><p>Hoy es {fecha}. {can('citas') || can('pedidos') ? (pendientes.length ? `Tienes ${pendientes.join(' y ')}.` : 'No tienes nada pendiente.') : 'Tu tienda está en línea.'}</p></header>

    <div className="rapidas" role="group" aria-label="Acciones rápidas">
      {can('citas') && <button type="button" onClick={() => p.nuevaCita()} disabled={!r.services.length}><CalendarPlus size={21} aria-hidden="true" />Nueva cita</button>}
      {can('ventaFuera') && <button type="button" onClick={() => p.vender()} disabled={!r.goods.some((product) => product.stock > 0)}><ShoppingCart size={21} aria-hidden="true" />Registrar venta</button>}
      {can('lotes') && <button type="button" onClick={() => p.reponer()} disabled={!r.goods.length}><ShoppingBag size={21} aria-hidden="true" />Registrar compra</button>}
      <button type="button" onClick={() => p.nuevoArticulo('producto')}><IconoProducto size={22} />Nuevo producto</button>
      <button type="button" onClick={() => p.nuevoArticulo('servicio')}><IconoServicio size={22} />Nuevo servicio</button>
      {can('clientes') ? <button type="button" onClick={() => p.editarCliente()}><UserPlus size={21} aria-hidden="true" />Nueva clienta</button> : <button type="button" onClick={() => p.ir('contenido')}><FileText size={21} aria-hidden="true" />Cambiar textos</button>}
    </div>

    {can('app') && !avisosListos && <button type="button" className="recordatorio" onClick={() => p.ir('app')}><BellRing size={22} aria-hidden="true" /><span><strong>Activa los avisos en este aparato</strong>Para enterarte de cada cita y pedido nuevo.</span><ChevronRight size={20} aria-hidden="true" /></button>}

    <Cifras lista={[
      can('citas') && { titulo: 'Citas de hoy', valor: r.todayAppointments.length, nota: r.toConfirm.length ? `${r.toConfirm.length} próximas por confirmar` : 'Todo confirmado', alTocar: () => p.ir('citas', 'hoy') },
      can('pedidos') && { titulo: 'Pedidos por atender', valor: r.openOrders.length, nota: 'Pendientes o preparando', alTocar: () => p.ir('pedidos', 'abiertos') },
      can('cobros') && { titulo: 'Por cobrar', valor: dinero(r.pendingBalance), nota: cuantos(r.owing.length, 'factura con saldo', 'facturas con saldo'), alTocar: () => p.ir('facturas', 'porcobrar') },
      can('cobros') && { titulo: 'Cobrado este mes', valor: dinero(r.collectedMonth), nota: 'Suma de los abonos', alTocar: () => p.ir('facturas', 'pagadas') },
      !can('pedidos') && { titulo: 'Servicios', valor: r.services.length, nota: `${r.services.filter((x) => x.active).length} visibles en la tienda`, alTocar: () => p.ir('catalogo', 'servicio') },
      !can('pedidos') && { titulo: 'Productos', valor: r.goods.length, nota: `${r.goods.filter((x) => x.active).length} visibles en la tienda`, alTocar: () => p.ir('catalogo', 'producto') },
    ]} />

    <div className="inicio">
      <div>
        {can('citas') && <section className="hoja">
          <h2>{r.todayAppointments.length ? 'Agenda de hoy' : 'Próximas citas'}<button type="button" className="enlace" onClick={() => p.ir('citas')}>Ver agenda</button></h2>
          {!r.todayAppointments.length && <p className="nota">Hoy no tienes citas.</p>}
          {r.todayAppointments.length > 0 && <ul className="filas">{r.todayAppointments.map((item) => <FilaCita key={item.id} item={item} corta />)}</ul>}
          {porDia(luego).map(([dia, lista]) => <div key={dia}><h3 className="sub">{dia === masDiasIso(r.today, 1) ? 'Mañana' : mayuscula(niceDate(dia))}</h3><ul className="filas">{lista.map((item) => <FilaCita key={item.id} item={item} corta />)}</ul></div>)}
        </section>}
        {can('cobros') && <GraficoCobros />}
        {!can('citas') && !can('pedidos') && <section className="hoja">
          <h2>Tu tienda</h2>
          <p className="nota">Aquí cambias tus servicios y productos, sus fotos y precios, y los textos de la web. Tus clientas te escriben por WhatsApp para pedir o agendar.</p>
          <div className="botones"><button type="button" className="btn btn-1" onClick={() => p.ir('catalogo')}>Ir al catálogo</button><button type="button" className="btn btn-2" onClick={() => p.ir('contenido')}>Cambiar textos</button></div>
        </section>}
      </div>
      {(can('pedidos') || can('existencia')) && <div>
        {can('pedidos') && <section className="hoja">
          <h2>Pedidos por atender<button type="button" className="enlace" onClick={() => p.ir('pedidos')}>Ver todos</button></h2>
          {r.openOrders.length ? <ul className="filas">{r.openOrders.slice(0, 5).map((order) => <FilaPedido key={order.id} order={order} corta />)}</ul> : <p className="nota">No hay pedidos pendientes.</p>}
        </section>}
        {can('existencia') && r.lowStock.length > 0 && <section className="hoja">
          <h2>Quedan pocas<button type="button" className="enlace" onClick={() => p.ir('catalogo', 'bajo')}>Ver en catálogo</button></h2>
          <ul className="filas">{r.lowStock.slice(0, 5).map((product) => <li key={claveProducto(product)} className="fila fila-poca">
            <Mini product={product} />
            <div className="fila-quien"><button type="button" className="fila-abrir" onClick={() => p.editarArticulo(product)}>{product.name}</button><span className="estado" data-tono={product.stock === 0 ? 'peligro' : 'espera'}>{product.stock === 0 ? 'Agotado' : `Quedan ${product.stock}`}</span></div>
            {can('lotes') && <button type="button" className="btn btn-2 btn-ch" onClick={() => p.reponer(product)}>Reponer</button>}
          </li>)}</ul>
        </section>}
      </div>}
    </div>
  </>
}
