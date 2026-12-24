// Citas: una agenda por días. Arriba, los próximos 14 días (con cuántas citas
// hay en cada uno); abajo, cada día con sus citas en orden de hora.
import { useMemo, useState } from 'react'
import { CalendarPlus, Check, Eye, ReceiptText, RotateCcw, Sparkles, Trash2, Wallet } from 'lucide-react'
import { IconoServicio } from '../ui'
import { mayuscula, APPOINTMENT_STATUSES, PAYMENT_STATUSES, coincide, cuantos, diaLargo, dinero, masDiasIso, mensajeCita, niceTime, nombrePago, parteDia, perkUntil, saldoDe, usePanel, waLink, type Appointment } from './comun'
import { BotonWa, BotonTitulo, BuscarEnLista, Cabecera, Estado, Filtros, Menu, Nada, NotaFactura, SelectEstado, usePaginas } from './piezas'

/** El paso que sigue para una cita: confirmar, o marcarla como hecha si ya es su día. */
export function pasoCita(item: Appointment, hoy: string): { texto: string; estado: string } | null {
  if (item.status === 'Pendiente') return { texto: 'Confirmar', estado: 'Confirmada' }
  if (item.status === 'Confirmada' && item.date <= hoy) return { texto: 'Ya se hizo', estado: 'Completada' }
  return null
}

export function FilaCita({ item, corta = false }: { item: Appointment; corta?: boolean }) {
  const p = usePanel()
  const invoice = p.facturaDe('cita', item.id)
  const paso = pasoCita(item, p.r.today)
  const wa = waLink(item.phone, mensajeCita(item))
  const cerrada = item.status === 'Cancelada'
  const guardar = (estado: string, pago: string) => p.cambiarEstado('appointment', item, estado, pago)
  return <li className="fila fila-cita" data-corta={corta} data-cerrada={cerrada}>
    <span className="fila-hora cifra">{niceTime(item.time)}</span>
    <div className="fila-quien">
      <button type="button" className="fila-abrir" onClick={() => p.verCita(item)}>{item.customerName}</button>
      <span>{item.serviceName}</span>
      {!corta && item.notes && <span className="fila-nota">Nota: {item.notes}</span>}
      {!corta && item.guaranteeDays > 0 && !cerrada && <span className="fila-nota"><Sparkles size={14} aria-hidden="true" />Retoque gratis hasta el {perkUntil(item.date, item.guaranteeDays)}</span>}
    </div>
    <div className="fila-monto"><strong className="cifra">{dinero(item.price)}</strong>{!corta && <NotaFactura invoice={invoice} pago={item.paymentStatus} />}</div>
    {corta
      ? <div className="fila-hacer">{paso ? <button type="button" className={`btn btn-ch ${item.status === 'Pendiente' ? 'btn-1' : 'btn-2'}`} onClick={() => guardar(paso.estado, item.paymentStatus)}><Check size={17} aria-hidden="true" />{paso.texto}</button> : <Estado valor={item.status} />}<BotonWa href={wa} nombre={item.customerName} /></div>
      : <div className="fila-hacer">
        <SelectEstado nombre={`Estado de la cita de ${item.customerName}`} valor={item.status} opciones={APPOINTMENT_STATUSES} alCambiar={(estado) => guardar(estado, item.paymentStatus)} />
        <SelectEstado nombre={`Pago de la cita de ${item.customerName}`} valor={item.paymentStatus} opciones={PAYMENT_STATUSES} texto={nombrePago} alCambiar={(pago) => guardar(item.status, pago)} />
        <BotonWa href={wa} nombre={item.customerName} />
        <Menu nombre={`Más acciones de la cita de ${item.customerName}`} acciones={[
          { texto: 'Ver la cita', icono: <Eye size={18} />, alTocar: () => p.verCita(item) },
          p.can('cobros') && !!invoice && invoice.status !== 'Cancelada' && saldoDe(invoice) > 0 && { texto: 'Registrar abono', icono: <Wallet size={18} />, alTocar: () => p.abonar(invoice) },
          p.can('cobros') && { texto: 'Ver la factura', icono: <ReceiptText size={18} />, apagada: !invoice, alTocar: () => invoice && p.verFactura(invoice) },
          { texto: 'Agendar otra igual', icono: <RotateCcw size={18} />, alTocar: () => p.nuevaCita({ name: item.customerName, phone: item.phone, email: item.email, time: item.time, ...(item.serviceId ? { serviceId: item.serviceId } : {}) }) },
          { texto: p.can('papelera') ? 'Enviar a la papelera' : 'Borrar cita', icono: <Trash2 size={18} />, peligro: true, alTocar: () => p.borrarRegistro('appointment', item) },
        ]} />
      </div>}
  </li>
}

export function Citas({ filtroInicial }: { filtroInicial: string }) {
  const p = usePanel()
  const { today, toConfirm, services } = p.r
  const [filtro, setFiltro] = useState(filtroInicial === 'hoy' ? `dia:${today}` : filtroInicial)
  const [busca, setBusca] = useState('')
  const dias = useMemo(() => {
    const cuenta = new Map<string, number>()
    for (const item of p.data.appointments) if (item.status !== 'Cancelada') cuenta.set(item.date, (cuenta.get(item.date) ?? 0) + 1)
    return Array.from({ length: 14 }, (_, i) => { const fecha = masDiasIso(today, i); return { fecha, citas: cuenta.get(fecha) ?? 0 } })
  }, [p.data, today])

  const citas = useMemo(() => {
    const rows = p.data.appointments.filter((item) => coincide(busca, item.appointmentNumber, item.customerName, item.serviceName, item.phone))
    const ascending = (list: Appointment[]) => [...list].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    const active = (item: Appointment) => item.status !== 'Cancelada' && item.status !== 'Completada'
    if (filtro.startsWith('dia:')) return ascending(rows.filter((item) => item.date === filtro.slice(4)))
    if (filtro === 'pendientes') return ascending(rows.filter((item) => item.status === 'Pendiente' && item.date >= today))
    if (filtro === 'pasadas') return rows.filter((item) => item.date < today || !active(item))
    if (filtro === 'todas') return rows
    return ascending(rows.filter((item) => item.date >= today && active(item)))
  }, [p.data, busca, filtro, today])
  const { trozo, control, tope } = usePaginas(citas, filtro + busca, 20)
  const grupos = useMemo(() => {
    const mapa = new Map<string, Appointment[]>()
    for (const item of trozo) mapa.set(item.date, [...(mapa.get(item.date) ?? []), item])
    return [...mapa]
  }, [trozo])
  const diaElegido = filtro.startsWith('dia:') ? filtro.slice(4) : ''
  const agendar = () => p.nuevaCita(diaElegido ? { date: diaElegido } : undefined)

  return <>
    <Cabecera titulo="Citas" detalle={toConfirm.length ? `${cuantos(toConfirm.length, 'cita espera', 'citas esperan')} tu confirmación.` : 'Todas las citas próximas están confirmadas.'}>
      <BotonTitulo icono={<CalendarPlus size={19} aria-hidden="true" />} texto="Nueva cita" corto="Nueva" apagado={!services.length} alTocar={agendar} />
    </Cabecera>

    <div className="dias" role="group" aria-label="Ver un día">{dias.map(({ fecha, citas: n }) => {
      const d = parteDia(fecha)
      return <button key={fecha} type="button" aria-pressed={diaElegido === fecha} data-vacio={!n} onClick={() => setFiltro(diaElegido === fecha ? '' : `dia:${fecha}`)}>
        <span aria-hidden="true">{fecha === today ? 'Hoy' : d.semana}</span><b aria-hidden="true">{d.dia}</b><i aria-hidden="true">{n || ''}</i>
        <span className="solo-lector">{`${diaLargo(fecha)}, ${n ? cuantos(n, 'cita', 'citas') : 'sin citas'}`}</span>
      </button>
    })}</div>

    <div className="herramientas tope" ref={tope}>
      <Filtros nombre="Filtrar citas" valor={diaElegido ? 'dia' : filtro} alCambiar={(id) => { if (id !== 'dia') setFiltro(id) }} opciones={[!!diaElegido && ['dia', `${parteDia(diaElegido).dia} ${parteDia(diaElegido).mes}`, citas.length], ['', 'Próximas'], ['pendientes', 'Por confirmar', toConfirm.length], ['pasadas', 'Pasadas y cerradas'], ['todas', 'Todas']]} />
      <BuscarEnLista texto="Clienta, servicio o teléfono" valor={busca} alCambiar={setBusca} />
    </div>
    {grupos.map(([fecha, lista]) => <section className="hoja" key={fecha}>
      <h2>{fecha === today ? `Hoy, ${diaLargo(fecha)}` : fecha === masDiasIso(today, 1) ? `Mañana, ${diaLargo(fecha)}` : mayuscula(diaLargo(fecha))}<small>{cuantos(lista.length, 'cita', 'citas')}</small></h2>
      <ul className="filas">{lista.map((item) => <FilaCita key={item.id} item={item} />)}</ul>
    </section>)}
    {control}
    {!citas.length && <Nada icono={<IconoServicio size={40} />} titulo={busca ? 'Nada con esa búsqueda' : diaElegido ? 'Ese día está libre' : 'No hay citas aquí'} texto={busca ? 'Prueba con otro nombre, servicio o teléfono.' : diaElegido ? 'Puedes agendar una cita para esa fecha.' : 'Cuando una clienta agende en la web, saldrá en esta lista.'}>
      {busca ? <button type="button" className="btn btn-2" onClick={() => setBusca('')}>Borrar búsqueda</button> : services.length > 0 && <button type="button" className="btn btn-2" onClick={agendar}>Agendar una cita</button>}
    </Nada>}
  </>
}
