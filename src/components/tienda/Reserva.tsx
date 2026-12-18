// Agendar una cita: el día (con los próximos a un toque), la hora y los datos.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CalendarHeart, Check } from 'lucide-react'
import { Capa, CapaCabeza, Foto, Girando, WhatsApp } from '../ui'
import { aIso, diasTexto, duracion, fechaLarga, horaBonita, hoyLocal, textoPrecio, type Articulo, type DatosClienta } from './util'

export type CitaLista = { appointmentNumber: string; summary: string; date: string; time: string }

/** Los próximos días para elegir con un toque, más el calendario del teléfono. */
export function ElegirDia({ valor, alCambiar, nombre = 'date' }: { valor: string; alCambiar: (iso: string) => void; nombre?: string }) {
  const hoy = new Date()
  const dias = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i)
    return { iso: aIso(d), numero: d.getDate(), semana: i === 0 ? 'Hoy' : new Intl.DateTimeFormat('es-DO', { weekday: 'short' }).format(d).replace('.', '') }
  })
  return <div className="elegir-dia">
    <div className="dias" role="group" aria-label="Próximos días">{dias.map((d) => <button type="button" key={d.iso} aria-pressed={d.iso === valor} onClick={() => alCambiar(d.iso)}><span aria-hidden="true">{d.semana}</span><b aria-hidden="true">{d.numero}</b><i className="solo-lector">{fechaLarga(d.iso)}</i></button>)}</div>
    <label className="campo"><span>Día de la cita {valor && <small>({fechaLarga(valor)})</small>}</span><input required name={nombre} type="date" min={hoyLocal()} value={valor} onChange={(event) => alCambiar(event.target.value)} /></label>
  </div>
}

export function Reserva({ servicio, alCerrar, alEnviar, enviando, error, lista, textos, marca, clienta, retoque, enlaceWa, verHistorial }: {
  servicio: Articulo | null; alCerrar: () => void; alEnviar: (event: FormEvent<HTMLFormElement>) => void; enviando: boolean; error: string; lista: CitaLista | null
  textos: Record<string, string>; marca: string; clienta: DatosClienta | null; retoque: boolean; enlaceWa: (texto: string) => string; verHistorial?: () => void
}) {
  const [ultimo, setUltimo] = useState<Articulo | null>(servicio)
  const [dia, setDia] = useState('')
  useEffect(() => { if (servicio) { setUltimo(servicio); setDia('') } }, [servicio])
  const cuerpo = useRef<HTMLDivElement>(null)
  useEffect(() => { cuerpo.current?.scrollTo({ top: 0 }) }, [lista, servicio])
  const s = servicio ?? ultimo
  if (!s) return null
  const dias = retoque ? s.guaranteeDays ?? 0 : 0
  return <Capa abierta={Boolean(servicio)} alCerrar={alCerrar} nombre={`${textos.appointmentTitle || 'Agenda tu cita'}: ${s.name}`} ancho={620} llena sePuedeCerrar={!enviando} className="reserva">
    <CapaCabeza titulo={lista ? 'Cita solicitada' : textos.appointmentTitle || 'Agenda tu cita'} alCerrar={enviando ? undefined : alCerrar} />
    <div className="capa-cuerpo" ref={cuerpo}>
      {lista ? <div className="listo">
        <span className="listo-arco" aria-hidden="true"><Check size={34} strokeWidth={1.6} /></span>
        <h3>Te esperamos en {marca}</h3>
        <dl><div><dt>Servicio</dt><dd>{s.name}</dd></div><div><dt>Día y hora</dt><dd>{fechaLarga(lista.date)}, {horaBonita(lista.time)}</dd></div><div><dt>Número de cita</dt><dd className="cifra">{lista.appointmentNumber}</dd></div></dl>
        <p>Te contactaremos por WhatsApp para confirmar el horario. Si quieres, avísanos tú primero.</p>
      </div> : <form id="cita" className="formulario" onSubmit={alEnviar}>
        <div className="reserva-servicio">
          <Foto src={s.image} alt="" sizes="72px" />
          <div><h3>{s.name}</h3><p>{duracion(s.durationMinutes)}, <span className="cifra">{textoPrecio(s.price)}</span></p>{dias > 0 && <p>Incluye retoque gratis hasta {diasTexto(dias)} después de tu cita</p>}</div>
        </div>
        <ElegirDia valor={dia} alCambiar={setDia} />
        <label className="campo"><span>Hora que prefieres</span><input required name="time" type="time" />{textos.schedule && <em>Horario: {textos.schedule}</em>}</label>
        {clienta && <p className="aviso-suave">Usamos tus datos de la última vez. Cámbialos si hace falta.</p>}
        <label className="campo"><span>Nombre completo</span><input required name="name" autoComplete="name" maxLength={120} defaultValue={clienta?.name} /></label>
        <label className="campo"><span>WhatsApp</span><input required name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="809 000 0000" defaultValue={clienta?.phone} /><em>Te escribimos ahí para confirmar el horario.</em></label>
        <label className="campo"><span>Correo electrónico <small>(opcional)</small></span><input name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} defaultValue={clienta?.email} /></label>
        <label className="campo"><span>Notas <small>(opcional)</small></span><textarea name="notes" rows={2} maxLength={600} placeholder="Alergias, primera vez, lo que quieras contarnos" /></label>
        {error && <p className="aviso-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{error}</p>}
      </form>}
    </div>
    {lista ? <div className="capa-pie capa-pie-columna">
      {enlaceWa('') && <a className="btn btn-wa btn-ancho" href={enlaceWa(lista.summary)} target="_blank" rel="noreferrer"><WhatsApp />Avisar por WhatsApp</a>}
      {verHistorial && <button type="button" className="btn btn-2 btn-ancho" onClick={verHistorial}><CalendarHeart size={18} aria-hidden="true" />Ver mis citas y pedidos</button>}
      <button type="button" className="btn btn-ancho" onClick={alCerrar}>Volver a la tienda</button>
    </div> : <div className="capa-pie"><button form="cita" className="btn btn-1 btn-ancho" disabled={enviando} data-ocupado={enviando}>{enviando ? <Girando texto="Agendando…" /> : 'Confirmar cita'}</button></div>}
  </Capa>
}
