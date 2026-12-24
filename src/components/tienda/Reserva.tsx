// Agendar una cita: el día en el calendario, una hora de la lista y los datos.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CalendarHeart, Check } from 'lucide-react'
import { Capa, CapaCabeza, Foto, Girando, WhatsApp } from '../ui'
import { ElegirDia, ElegirHora } from './Calendario'
import { Numero, useRevision } from './Campos'
import { diasTexto, duracion, fechaLarga, horaBonita, revisarCorreo, revisarNombre, revisarTelefono, textoPrecio, type Articulo, type DatosClienta } from './util'

export type CitaLista = { appointmentNumber: string; summary: string; date: string; time: string }

export function Reserva({ servicio, alCerrar, alEnviar, enviando, error, lista, textos, marca, clienta, retoque, enlaceWa, verHistorial }: {
  servicio: Articulo | null; alCerrar: () => void; alEnviar: (event: FormEvent<HTMLFormElement>) => void; enviando: boolean; error: string; lista: CitaLista | null
  textos: Record<string, string>; marca: string; clienta: DatosClienta | null; retoque: boolean; enlaceWa: (texto: string) => string; verHistorial?: () => void
}) {
  const [ultimo, setUltimo] = useState<Articulo | null>(servicio)
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('')
  const { revisar, escucha, campo, falla, limpiar, quitar } = useRevision({ date: (v) => (v ? '' : 'Escoge el día de tu cita.'), time: (v) => (v || !dia ? '' : 'Escoge una hora.'), name: revisarNombre, phone: revisarTelefono, email: revisarCorreo })
  useEffect(() => { if (servicio) { setUltimo(servicio); setDia(''); setHora(''); limpiar() } }, [servicio]) // eslint-disable-line react-hooks/exhaustive-deps
  const cuerpo = useRef<HTMLDivElement>(null)
  useEffect(() => { cuerpo.current?.scrollTo({ top: 0 }) }, [lista, servicio])
  const s = servicio ?? ultimo
  if (!s) return null
  const dias = retoque ? s.guaranteeDays ?? 0 : 0
  return <Capa abierta={Boolean(servicio)} alCerrar={alCerrar} nombre={`${textos.appointmentTitle || 'Agenda tu cita'}: ${s.name}`} ancho={lista ? 560 : 840} llena sePuedeCerrar={!enviando} className="reserva">
    <CapaCabeza titulo={lista ? 'Cita solicitada' : textos.appointmentTitle || 'Agenda tu cita'} alCerrar={enviando ? undefined : alCerrar} />
    <div className="capa-cuerpo" ref={cuerpo}>
      {lista ? <div className="listo">
        <h3><Check size={30} strokeWidth={2} aria-hidden="true" />Te esperamos en {marca}</h3>
        <Numero valor={lista.appointmentNumber} />
        <dl><div><dt>Servicio</dt><dd>{s.name}</dd></div><div><dt>Día y hora</dt><dd>{fechaLarga(lista.date)}, {horaBonita(lista.time)}</dd></div></dl>
        <p>Te contactaremos por WhatsApp para confirmar el horario. Si quieres, avísanos tú primero.</p>
      </div> : <form id="cita" className="formulario" {...escucha} onSubmit={(event) => { event.preventDefault(); if (revisar(event.currentTarget)) alEnviar(event) }}>
        <div className="reserva-servicio">
          <Foto src={s.image} alt="" sizes="72px" />
          <div><h3>{s.name}</h3><p>{duracion(s.durationMinutes)}, <span className="cifra">{textoPrecio(s.price)}</span></p>{dias > 0 && <p>Incluye retoque gratis hasta {diasTexto(dias)} después de tu cita</p>}</div>
        </div>
        <div className="reserva-cuando">
          <ElegirDia valor={dia} alCambiar={(nuevo) => { setDia(nuevo); quitar('date') }} horario={textos.schedule} minutos={s.durationMinutes} falla={falla('date')} />
          <ElegirHora valor={hora} alCambiar={(nueva) => { setHora(nueva); quitar('time') }} dia={dia} minutos={s.durationMinutes} horario={textos.schedule} falla={falla('time')} />
        </div>
        {clienta && <p className="aviso-suave">Usamos tus datos de la última vez. Cámbialos si hace falta.</p>}
        <div className="campos-2">
          <label className="campo"><span>Nombre completo</span><input required name="name" autoComplete="name" maxLength={120} defaultValue={clienta?.name} {...campo('name')} />{falla('name')}</label>
          <label className="campo"><span>WhatsApp</span><input required name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="809 000 0000" defaultValue={clienta?.phone} {...campo('phone')} />{falla('phone') ?? <em>Te escribimos ahí para confirmar la hora.</em>}</label>
        </div>
        <label className="campo"><span>Correo electrónico <small>(opcional)</small></span><input name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} defaultValue={clienta?.email} {...campo('email')} />{falla('email')}</label>
        <label className="campo"><span>Notas <small>(opcional)</small></span><textarea name="notes" rows={2} maxLength={600} placeholder="Alergias, primera vez, lo que quieras contarnos" /></label>
        {error && <p className="aviso-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{error}</p>}
      </form>}
    </div>
    {lista ? <div className="capa-pie capa-pie-columna">
      {enlaceWa('') && <a className="btn btn-wa btn-ancho" href={enlaceWa(lista.summary)} target="_blank" rel="noreferrer"><WhatsApp />Avisar por WhatsApp</a>}
      {verHistorial && <button type="button" className="btn btn-2 btn-ancho" onClick={verHistorial}><CalendarHeart size={18} aria-hidden="true" />Ver mis citas y pedidos</button>}
      <button type="button" className="btn btn-ancho" onClick={alCerrar}>Volver a la tienda</button>
    </div> : <div className="capa-pie reserva-pie"><p>{dia ? <><b>{fechaLarga(dia)}</b>{hora && `, ${horaBonita(hora)}`}</> : 'Escoge el día y la hora'}</p><button form="cita" className="btn btn-1" disabled={enviando} data-ocupado={enviando}>{enviando ? <Girando texto="Agendando…" /> : 'Confirmar cita'}</button></div>}
  </Capa>
}
