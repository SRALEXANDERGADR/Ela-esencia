// «Mis citas y pedidos» (plan Completo): cómo va cada cosa y lo que la clienta
// puede cambiar o cancelar mientras no esté confirmada.
import { useState } from 'react'
import { AlertCircle, CalendarDays, CalendarHeart, RotateCw, ShoppingBag } from 'lucide-react'
import { Capa, CapaCabeza, Foto, Girando, WhatsApp } from '../ui'
import { ElegirDia, ElegirHora } from './Calendario'
import { PASO_CITA, PASO_PEDIDO, PASOS_CITA, PASOS_PEDIDO, diaCorto, diasTexto, dinero, fechaLarga, horaBonita, masDias, textoPrecio, type Historial as Datos, type MiCita, type MiPedido } from './util'

/** Los pasos de una cita o pedido, del primero al último. */
function Pasos({ pasos, actual }: { pasos: string[]; actual: number }) {
  return <ol className="pasos">{pasos.map((nombre, i) => <li key={nombre} className={i < actual ? 'hecho' : i === actual ? 'ahora' : ''} aria-current={i === actual ? 'step' : undefined}>{nombre}</li>)}</ol>
}

function Cita({ cita, horario, ocupada, enlace, alMover, alCancelar }: { cita: MiCita; horario: string; ocupada: boolean; enlace: string; alMover: (cita: MiCita, dia: string, hora: string) => Promise<boolean>; alCancelar: (cita: MiCita) => void }) {
  const [modo, setModo] = useState<'' | 'mover' | 'cancelar'>('')
  const [dia, setDia] = useState(cita.date)
  const [hora, setHora] = useState(cita.time)
  const cancelada = cita.status === 'Cancelada'
  const d = diaCorto(cita.date)
  return <article className={`mia ${cancelada ? 'mia-cancelada' : ''}`}>
    <div className="mia-arriba">
      <div className="mia-fecha"><span>{d.mes}</span><b>{d.dia}</b></div>
      <div><h3>{cita.serviceName}</h3><p>{d.semana}, {horaBonita(cita.time)}</p><p className="cifra">{textoPrecio(cita.price)}</p></div>
    </div>
    {cancelada ? <p className="estado" data-tono="quieto">Cita cancelada</p> : <Pasos pasos={PASOS_CITA} actual={PASO_CITA[cita.status] ?? 0} />}
    {!cancelada && cita.guaranteeDays > 0 && <p className="mia-nota">Retoque gratis hasta el {masDias(cita.date, cita.guaranteeDays)}</p>}
    {modo === 'mover' && <div className="mia-cambio">
      <ElegirDia valor={dia} alCambiar={setDia} horario={horario} nombre={`dia-${cita.number}`} />
      <ElegirHora valor={hora} alCambiar={setHora} dia={dia} horario={horario} nombre={`hora-${cita.number}`} />
      {dia && hora && <p>Nueva fecha: <b>{fechaLarga(dia)}</b>, {horaBonita(hora)}</p>}
      <div className="capa-pie-2"><button type="button" className="btn btn-1" disabled={ocupada || !dia || !hora} onClick={async () => { if (await alMover(cita, dia, hora)) setModo('') }}>{ocupada ? <Girando texto="Guardando…" /> : 'Guardar nueva fecha'}</button><button type="button" className="btn btn-2" disabled={ocupada} onClick={() => setModo('')}>No cambiar</button></div>
    </div>}
    {modo === 'cancelar' && <div className="mia-cambio"><p>¿Cancelar tu cita de {cita.serviceName} del {d.semana} {d.dia} de {d.mes}?</p><div className="capa-pie-2"><button type="button" className="btn btn-peligro" disabled={ocupada} onClick={() => alCancelar(cita)}>{ocupada ? <Girando texto="Un momento…" /> : 'Sí, cancelar'}</button><button type="button" className="btn btn-2" disabled={ocupada} onClick={() => setModo('')}>No cancelar</button></div></div>}
    {!modo && <div className="mia-acciones">
      {cita.canMove && <button type="button" className="btn btn-2 btn-ch" onClick={() => setModo('mover')}><CalendarDays size={16} aria-hidden="true" />Cambiar fecha</button>}
      {cita.canCancel && <button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => setModo('cancelar')}>Cancelar cita</button>}
      {enlace && <a className="enlace enlace-alto" href={enlace} target="_blank" rel="noreferrer"><WhatsApp size={17} />Escribir sobre esta cita</a>}
    </div>}
    <p className="mia-numero cifra">{cita.number}</p>
  </article>
}

function Pedido({ pedido, ocupado, enlace, alCambiar }: { pedido: MiPedido; ocupado: boolean; enlace: string; alCambiar: (pedido: MiPedido, rellenar: boolean) => void }) {
  const [modo, setModo] = useState<'' | 'cambiar' | 'cancelar'>('')
  const cancelado = pedido.status === 'Cancelado'
  const piezas = pedido.items.reduce((suma, item) => suma + item.quantity, 0)
  const pagado = pedido.paymentStatus === 'Pagado'
  return <article className={`mia ${cancelado ? 'mia-cancelada' : ''}`}>
    <div className="mia-arriba mia-pedido">
      <div><h3 className="cifra">{dinero(pedido.total)}</h3><p>{piezas} {piezas === 1 ? 'artículo' : 'artículos'}, {new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long' }).format(new Date(pedido.createdAt))}</p></div>
      {!cancelado && <span className="estado" data-tono={pagado ? 'bien' : 'espera'}>{pagado ? 'Pagado' : 'Por pagar'}</span>}
    </div>
    {cancelado ? <p className="estado" data-tono="quieto">Pedido cancelado</p> : <Pasos pasos={PASOS_PEDIDO} actual={PASO_PEDIDO[pedido.status] ?? 0} />}
    <ul className="mia-cosas">{pedido.items.map((item, i) => <li key={`${item.productId}-${i}`}><Foto src={item.image} alt="" sizes="48px" /><div>{item.quantity} × {item.name}{item.guaranteeDays > 0 && <small>Cambio hasta {diasTexto(item.guaranteeDays)} después de recibirlo</small>}</div><b className="cifra">{dinero(item.price * item.quantity)}</b></li>)}</ul>
    {modo && <div className="mia-cambio">
      <p>{modo === 'cambiar' ? 'Tu pedido se cancela y lo que tenía vuelve a tu bolsa. Ahí cambias lo que quieras y lo envías otra vez.' : `¿Cancelar el pedido ${pedido.number}?`}</p>
      <div className="capa-pie-2"><button type="button" className={`btn ${modo === 'cambiar' ? 'btn-1' : 'btn-peligro'}`} disabled={ocupado} onClick={() => alCambiar(pedido, modo === 'cambiar')}>{ocupado ? <Girando texto="Un momento…" /> : modo === 'cambiar' ? 'Sí, cambiarlo' : 'Sí, cancelar'}</button><button type="button" className="btn btn-2" disabled={ocupado} onClick={() => setModo('')}>No</button></div>
    </div>}
    {!modo && <div className="mia-acciones">
      {pedido.canChange && <><button type="button" className="btn btn-2 btn-ch" onClick={() => setModo('cambiar')}><ShoppingBag size={16} aria-hidden="true" />Cambiar pedido</button><button type="button" className="btn btn-peligro-2 btn-ch" onClick={() => setModo('cancelar')}>Cancelar pedido</button></>}
      {enlace && <a className="enlace enlace-alto" href={enlace} target="_blank" rel="noreferrer"><WhatsApp size={17} />Escribir sobre este pedido</a>}
    </div>}
    <p className="mia-numero cifra">{pedido.number}</p>
  </article>
}

export function Historial({ horario, abierto, alCerrar, pestana, alPestana, cuantos, datos, cargando, error, ocupado, alRecargar, enlaceWa, alMover, alCancelar, alCambiar }: {
  horario: string; abierto: boolean; alCerrar: () => void; pestana: 'citas' | 'pedidos'; alPestana: (p: 'citas' | 'pedidos') => void; cuantos: { orders: number; appointments: number }
  datos: Datos; cargando: boolean; error: string; ocupado: string; alRecargar: () => void; enlaceWa: (texto: string) => string
  alMover: (cita: MiCita, dia: string, hora: string) => Promise<boolean>; alCancelar: (cita: MiCita) => void; alCambiar: (pedido: MiPedido, rellenar: boolean) => void
}) {
  const citas = pestana === 'citas'
  const vacio = citas ? !datos.appointments.length : !datos.orders.length
  return <Capa abierta={abierto} alCerrar={alCerrar} lado="derecha" nombre="Mis citas y pedidos">
    <CapaCabeza titulo="Mis citas y pedidos" alCerrar={alCerrar}><button type="button" className="btn-icono" onClick={alRecargar} disabled={cargando} aria-label="Actualizar">{cargando ? <span className="gira" /> : <RotateCw size={19} aria-hidden="true" />}</button></CapaCabeza>
    <div className="capa-cuerpo">
      <div className="pestanas" role="group" aria-label="Qué quieres ver">
        <button type="button" aria-pressed={citas} onClick={() => alPestana('citas')}>Citas ({cuantos.appointments})</button>
        <button type="button" aria-pressed={!citas} onClick={() => alPestana('pedidos')}>Pedidos ({cuantos.orders})</button>
      </div>
      {error && <p className="aviso-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{error}</p>}
      {cargando && vacio && <div className="esqueletos" aria-label="Buscando…"><i /><i /></div>}
      {citas
        ? datos.appointments.map((cita) => <Cita key={cita.number} cita={cita} horario={horario} ocupada={ocupado === cita.number} enlace={enlaceWa(`Hola, es sobre mi cita ${cita.number} (${cita.serviceName}).`)} alMover={alMover} alCancelar={alCancelar} />)
        : datos.orders.map((pedido) => <Pedido key={pedido.number} pedido={pedido} ocupado={ocupado === pedido.number} enlace={enlaceWa(`Hola, es sobre mi pedido ${pedido.number}.`)} alCambiar={alCambiar} />)}
      {!cargando && vacio && <div className="vacio"><CalendarHeart size={40} strokeWidth={1.3} aria-hidden="true" /><h3>{citas ? 'Todavía no tienes citas' : 'Todavía no tienes pedidos'}</h3><p>{citas ? 'Cuando agendes una, aquí verás la fecha y cómo va.' : 'Cuando envíes uno, aquí verás cómo va.'}</p></div>}
      <p className="capa-nota">Se guardan solo en este teléfono. Mientras no te confirmemos, puedes cambiar la fecha de tu cita o tu pedido.</p>
    </div>
  </Capa>
}
