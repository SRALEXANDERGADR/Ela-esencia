// Escoger el día y la hora de una cita: un solo calendario, con los días que no
// se atiende apagados, y las horas del horario que escribió la dueña.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { aIso, abreEse, fechaLarga, horaBonita, horasPara, hoyLocal, leerHorario } from './util'

const SEMANA = [['D', 'domingo'], ['L', 'lunes'], ['M', 'martes'], ['M', 'miércoles'], ['J', 'jueves'], ['V', 'viernes'], ['S', 'sábado']]
const nombreMes = (d: Date) => new Intl.DateTimeFormat('es-DO', { month: 'long', year: 'numeric' }).format(d)

export function ElegirDia({ valor, alCambiar, horario, minutos = 30, nombre = 'date', falla }: { valor: string; alCambiar: (iso: string) => void; horario: string; minutos?: number; nombre?: string; falla?: ReactNode }) {
  const cuando = useMemo(() => leerHorario(horario), [horario])
  const hoy = hoyLocal()
  const sePuede = (iso: string) => iso >= hoy && abreEse(iso, cuando.dias) && (iso !== hoy || horasPara(cuando, minutos, iso).length > 0)
  const diasDe = (mes: Date) => Array.from({ length: new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate() }, (_, i) => aIso(new Date(mes.getFullYear(), mes.getMonth(), i + 1)))
  const [mes, setMes] = useState(() => {
    const base = valor ? new Date(`${valor}T12:00:00`) : new Date()
    const este = new Date(base.getFullYear(), base.getMonth(), 1)
    // Si a este mes ya no le quedan días, empieza en el próximo.
    return diasDe(este).some(sePuede) ? este : new Date(este.getFullYear(), este.getMonth() + 1, 1)
  })
  // Las semanas que ya pasaron no ocupan sitio.
  const ahora = new Date()
  const domingo = aIso(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - ahora.getDay()))
  const dias = diasDe(mes).filter((iso) => iso >= domingo)
  const dia = (iso: string) => Number(iso.slice(8))
  const primero = dias.includes(valor) ? valor : dias.find(sePuede)
  const caja = useRef<HTMLDivElement>(null)
  const pasar = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1))
  const primerMes = mes <= new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  function alTeclear(event: KeyboardEvent) {
    const salto = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
    if (!salto) return
    event.preventDefault()
    const botones = Array.from(caja.current?.querySelectorAll<HTMLButtonElement>('.calendario-dias button') ?? [])
    for (let i = botones.indexOf(document.activeElement as HTMLButtonElement) + salto; i >= 0 && i < botones.length; i += salto) if (!botones[i].disabled) { botones[i].focus(); return }
  }
  return <div className="campo calendario" data-dato={nombre} ref={caja} role="group" aria-label="Día de la cita">
    <div className="calendario-arriba">
      <span className="campo-titulo">Día</span>
      <div><button type="button" className="btn-icono" onClick={() => pasar(-1)} disabled={primerMes} aria-label="Mes anterior"><ChevronLeft size={20} aria-hidden="true" /></button><b aria-live="polite">{nombreMes(mes)}</b><button type="button" className="btn-icono" onClick={() => pasar(1)} aria-label="Mes siguiente"><ChevronRight size={20} aria-hidden="true" /></button></div>
    </div>
    <div className="calendario-semana" aria-hidden="true">{SEMANA.map(([letra, dia]) => <span key={dia}>{letra}</span>)}</div>
    <div className="calendario-dias" onKeyDown={alTeclear}>{dias.map((iso, i) => {
      const bien = sePuede(iso)
      return <button type="button" key={iso} style={i ? undefined : { gridColumnStart: new Date(`${iso}T12:00:00`).getDay() + 1 }} disabled={!bien} tabIndex={iso === primero ? 0 : -1} aria-pressed={iso === valor} aria-current={iso === hoy ? 'date' : undefined} aria-label={fechaLarga(iso)} onClick={() => alCambiar(iso)}>{dia(iso)}</button>
    })}</div>
    <input type="hidden" name={nombre} value={valor} />
    {falla}
  </div>
}

export function ElegirHora({ valor, alCambiar, dia, minutos = 30, horario, nombre = 'time', falla }: { valor: string; alCambiar: (hora: string) => void; dia: string; minutos?: number; horario: string; nombre?: string; falla?: ReactNode }) {
  const horas = useMemo(() => (dia ? horasPara(leerHorario(horario), minutos, dia) : []), [dia, minutos, horario])
  // Si al cambiar de día esa hora ya no se puede, se quita.
  useEffect(() => { if (valor && dia && !horas.includes(valor)) alCambiar('') }, [horas]) // eslint-disable-line react-hooks/exhaustive-deps
  const tramos: Array<[string, string[]]> = [['Mañana', horas.filter((h) => h < '12:00')], ['Tarde', horas.filter((h) => h >= '12:00')]]
  return <div className="campo horas" data-dato={nombre} role="group" aria-label="Hora de la cita">
    <span className="campo-titulo">Hora</span>
    {!dia ? <p className="horas-nota">Escoge primero el día y aquí salen las horas.</p>
      : !horas.length ? <p className="horas-nota">Ese día no quedan horas. Escoge otro.</p>
      : tramos.filter(([, lista]) => lista.length).map(([tramo, lista]) => <div key={tramo} role="group" aria-label={tramo}><small>{tramo}</small><div>{lista.map((h) => <button type="button" key={h} aria-pressed={h === valor} aria-label={horaBonita(h)} onClick={() => alCambiar(h)}>{horaBonita(h).replace(/ [ap]\. m\./, '')}</button>)}</div></div>)}
    <input type="hidden" name={nombre} value={valor} />
    {falla}
  </div>
}
