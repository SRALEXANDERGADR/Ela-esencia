// Buscador del panel: clientas, citas, pedidos, facturas, artículos y pantallas
// en un solo lugar. Se abre con Ctrl + K o con la tecla «/».
import { useEffect, useId, useMemo, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { ChevronRight, ReceiptText, Search, Users, X } from 'lucide-react'
import { Capa, IconoProducto, IconoServicio } from '../ui'
import { coincide, dinero, niceDate, niceTime, shortDate, telefono, usePanel, type Tab } from './comun'
import { Estado, EstadoFactura, Mini } from './piezas'

export type Pantalla = { id: Tab; texto: string; detalle: string; icono: ReactNode }
type Resultado = { clave: string; icono: ReactNode; titulo: string; detalle: string; lado?: ReactNode; abrir: () => void }

export function Buscador({ abierto, alCerrar, pantallas }: { abierto: boolean; alCerrar: () => void; pantallas: Pantalla[] }) {
  const p = usePanel()
  const [busca, setBusca] = useState('')
  const [en, setEn] = useState(0)
  const id = useId()
  useEffect(() => { if (abierto) { setBusca(''); setEn(0) } }, [abierto])
  const grupos = useMemo(() => {
    const { data, can } = p
    const q = busca.trim()
    const iconoPantalla = (icono: ReactNode) => <span className="mini-icono">{icono}</span>
    const aPantallas = pantallas.filter((x) => coincide(q, x.texto, x.detalle)).map((x): Resultado => ({ clave: `s-${x.id}`, icono: iconoPantalla(x.icono), titulo: x.texto, detalle: x.detalle, abrir: () => p.ir(x.id) }))
    if (q.length < 2) return [['Ir a', aPantallas]] as Array<[string, Resultado[]]>
    return ([
      ['Clientas', can('clientes') ? data.customers.filter((x) => coincide(q, x.name, x.phone, x.email)).slice(0, 5).map((x): Resultado => ({ clave: `u-${x.id}`, icono: iconoPantalla(<Users size={20} aria-hidden="true" />), titulo: x.name, detalle: telefono(x.phone) || x.email, abrir: () => p.verCliente(x) })) : []],
      ['Citas', can('citas') ? data.appointments.filter((x) => coincide(q, x.customerName, x.serviceName, x.appointmentNumber, x.phone)).slice(0, 5).map((x): Resultado => ({ clave: `c-${x.id}`, icono: iconoPantalla(<IconoServicio />), titulo: x.customerName, detalle: `${x.serviceName}, ${niceDate(x.date)} a las ${niceTime(x.time)}`, lado: <Estado valor={x.status} />, abrir: () => p.verCita(x) })) : []],
      ['Pedidos', can('pedidos') ? data.orders.filter((x) => coincide(q, x.customerName, x.orderNumber, x.phone, ...x.items.map((item) => item.name))).slice(0, 5).map((x): Resultado => ({ clave: `o-${x.id}`, icono: iconoPantalla(<IconoProducto />), titulo: x.customerName, detalle: `${x.orderNumber}, ${dinero(x.total)}`, lado: <Estado valor={x.status} />, abrir: () => p.verPedido(x) })) : []],
      ['Facturas', can('cobros') ? data.invoices.filter((x) => coincide(q, x.folio, x.customerName)).slice(0, 5).map((x): Resultado => ({ clave: `f-${x.id}`, icono: iconoPantalla(<ReceiptText size={20} aria-hidden="true" />), titulo: `${x.folio}, ${x.customerName}`, detalle: `${dinero(x.total)}, ${shortDate(x.createdAt)}`, lado: <EstadoFactura invoice={x} />, abrir: () => p.verFactura(x) })) : []],
      ['Catálogo', data.products.filter((x) => coincide(q, x.name, x.category)).slice(0, 6).map((x): Resultado => ({ clave: `p-${x.id}`, icono: <Mini product={x} />, titulo: x.name, detalle: `${x.category}, ${x.price > 0 ? dinero(x.price) : 'precio a consultar'}`, abrir: () => p.editarArticulo(x) }))],
      ['Pantallas', aPantallas],
    ] as Array<[string, Resultado[]]>).filter(([, lista]) => lista.length > 0)
  }, [p, busca, pantallas])
  const todos = grupos.flatMap(([, lista]) => lista)
  const elegir = (resultado: Resultado) => { alCerrar(); resultado.abrir() }
  const alTeclear = (event: KeyboardEvent) => {
    if (event.key === 'Enter') { event.preventDefault(); if (todos[en]) elegir(todos[en]); return }
    const salto = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!salto || !todos.length) return
    event.preventDefault()
    const nuevo = (en + salto + todos.length) % todos.length
    setEn(nuevo); document.getElementById(`${id}-${todos[nuevo].clave}`)?.scrollIntoView({ block: 'nearest' })
  }
  return <Capa abierta={abierto} alCerrar={alCerrar} nombre="Buscar en el panel" ancho={620} llena className="capa-buscador">
    <div className="buscador-cabeza"><Search size={21} aria-hidden="true" />
      <input autoFocus type="search" enterKeyHint="go" role="combobox" aria-expanded="true" aria-controls={`${id}-lista`} aria-activedescendant={todos[en] ? `${id}-${todos[en].clave}` : undefined} aria-label="Buscar en el panel" placeholder="Clienta, teléfono, pedido, artículo…" value={busca} onChange={(event) => { setBusca(event.target.value); setEn(0) }} onKeyDown={alTeclear} />
      <button type="button" className="btn-icono" onClick={alCerrar} aria-label="Cerrar"><X size={22} aria-hidden="true" /></button></div>
    <div className="buscador-lista" id={`${id}-lista`} role="listbox" aria-label="Resultados">
      {grupos.map(([titulo, lista]) => <div key={titulo} role="group" aria-label={titulo}><h3 aria-hidden="true">{titulo}</h3>{lista.map((x) => <button key={x.clave} id={`${id}-${x.clave}`} type="button" role="option" tabIndex={-1} aria-selected={todos[en]?.clave === x.clave} onPointerMove={() => { const n = todos.findIndex((t) => t.clave === x.clave); if (n !== en) setEn(n) }} onClick={() => elegir(x)}>{x.icono}<span><strong>{x.titulo}</strong><small>{x.detalle}</small></span>{x.lado ?? <ChevronRight size={18} aria-hidden="true" />}</button>)}</div>)}
      {!todos.length && <p className="nota">No encontramos «{busca}». Prueba con el nombre, el teléfono o el número de pedido.</p>}
    </div>
  </Capa>
}
