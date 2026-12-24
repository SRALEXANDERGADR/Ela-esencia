// Clientas: cada una con lo que ha comprado, sus citas y lo que debe.
import { useMemo, useState } from 'react'
import { CalendarPlus, Eye, Pencil, Trash2, UserPlus, Users } from 'lucide-react'
import { coincide, cuantos, dinero, haceCuanto, primerNombre, saldoDe, shopName, telefono, usePanel, waLink, type AdminData, type Customer } from './comun'
import { BotonWa, BotonTitulo, BuscarEnLista, Cabecera, Filtros, Menu, Nada, Orden, usePaginas } from './piezas'

/** Historial de una clienta: pedidos, citas, facturas, lo que debe y su última actividad. */
export function historialDe(data: AdminData, customer: Customer) {
  const orders = data.orders.filter((order) => order.customerId === customer.id)
  const appointments = data.appointments.filter((item) => item.customerId === customer.id)
  const debe = data.invoices.filter((invoice) => invoice.customerId === customer.id && invoice.status !== 'Cancelada').reduce((sum, invoice) => sum + saldoDe(invoice), 0)
  const ultima = Math.max(new Date(customer.createdAt).getTime(), ...orders.map((order) => new Date(order.createdAt).getTime()), ...appointments.map((item) => new Date(item.createdAt).getTime()))
  return { orders, appointments, debe, ultima }
}
export const saludoWa = (customer: Customer) => waLink(customer.phone, `Hola ${primerNombre(customer.name)}, te escribimos de ${shopName()}.`)

export function Clientes() {
  const p = usePanel()
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [orden, setOrden] = useState('recientes')
  const todas = useMemo(() => p.data.customers.map((customer) => ({ customer, ...historialDe(p.data, customer) })), [p.data])
  const lista = useMemo(() => {
    const rows = todas.filter(({ customer, debe }) => (filtro === 'deben' ? debe > 0 : true) && coincide(busca, customer.name, customer.email, customer.phone, customer.notes))
    return [...rows].sort((a, b) => orden === 'nombre' ? a.customer.name.localeCompare(b.customer.name, 'es') : orden === 'debe' ? b.debe - a.debe : b.ultima - a.ultima)
  }, [todas, busca, filtro, orden])
  const { trozo, control, tope } = usePaginas(lista, filtro + busca + orden)
  const deben = todas.filter((fila) => fila.debe > 0).length
  return <>
    <Cabecera titulo="Clientas" detalle="Se guardan solas cuando hacen un pedido o agendan una cita."><BotonTitulo icono={<UserPlus size={19} aria-hidden="true" />} texto="Nueva clienta" corto="Nueva" alTocar={() => p.editarCliente()} /></Cabecera>
    <div className="herramientas tope" ref={tope}>
      <Filtros nombre="Filtrar clientas" valor={filtro} alCambiar={setFiltro} opciones={[['', 'Todas', todas.length], ['deben', 'Con saldo pendiente', deben]]} />
      <div className="buscar-orden">
        <BuscarEnLista texto="Nombre, correo o teléfono" valor={busca} alCambiar={setBusca} />
        <Orden valor={orden} alCambiar={setOrden} opciones={[['recientes', 'Más recientes'], ['nombre', 'Nombre'], ['debe', 'Deben más']]} />
      </div>
    </div>
    {lista.length > 0 && <div className="hoja">
      <div className="filas-cabeza fila-clienta" aria-hidden="true"><span>Clienta</span><span>Historial</span><span>Debe</span><span /></div>
      <ul className="filas">{trozo.map(({ customer, orders, appointments, debe, ultima }) => <li key={customer.id} className="fila fila-clienta">
        <div className="fila-quien">
          <button type="button" className="fila-abrir" onClick={() => p.verCliente(customer)}>{customer.name}</button>
          <span>{telefono(customer.phone) || customer.email || 'Sin teléfono'}</span>
          {customer.notes && <span className="fila-nota">{customer.notes}</span>}
        </div>
        <div className="fila-cosas"><span>{[appointments.length > 0 && cuantos(appointments.length, 'cita', 'citas'), orders.length > 0 && cuantos(orders.length, 'pedido', 'pedidos')].filter(Boolean).join(', ') || 'Sin movimientos'}</span><span className="fila-nota">{haceCuanto(new Date(ultima))}</span></div>
        <div className="fila-monto">{debe > 0 ? <><span className="rotulo">Debe</span><strong className="cifra">{dinero(debe)}</strong></> : <span>Al día</span>}</div>
        <div className="fila-hacer">
          <BotonWa href={saludoWa(customer)} nombre={customer.name} />
          <Menu nombre={`Más acciones de ${customer.name}`} acciones={[
            { texto: 'Ver su historial', icono: <Eye size={18} />, alTocar: () => p.verCliente(customer) },
            p.can('citas') && p.r.services.length > 0 && { texto: 'Agendar una cita', icono: <CalendarPlus size={18} />, alTocar: () => p.nuevaCita({ name: customer.name, phone: customer.phone, email: customer.email }) },
            { texto: 'Editar sus datos', icono: <Pencil size={18} />, alTocar: () => p.editarCliente(customer) },
            { texto: p.can('papelera') ? 'Enviar a la papelera' : 'Borrar clienta', icono: <Trash2 size={18} />, peligro: true, alTocar: () => p.borrarCliente(customer) },
          ]} />
        </div>
      </li>)}</ul>
    </div>}
    {control}
    {!lista.length && <Nada icono={<Users size={38} strokeWidth={1.4} aria-hidden="true" />} titulo={busca ? 'Nadie con esa búsqueda' : filtro ? 'Nadie te debe' : 'Todavía no hay clientas'} texto={busca ? 'Prueba con otro nombre o teléfono.' : filtro ? undefined : 'Saldrán aquí con su primer pedido o cita. También puedes agregarlas tú.'}>{busca && <button type="button" className="btn btn-2" onClick={() => setBusca('')}>Borrar búsqueda</button>}</Nada>}
  </>
}
