// Finanzas. Las cuentas son las de siempre (ver `cuentas` en comun.ts). Aquí cada
// caja enseña su suma completa, para que se entienda de dónde sale cada número.
import { useMemo, useState } from 'react'
import { AlertTriangle, ChevronDown, Layers, ShoppingBag, ShoppingCart, Trash2, Wallet } from 'lucide-react'
import { saveContent } from '@/lib/store'
import { Girando } from '../ui'
import { cuentas, cuantos, dinero, lotStatus, shortDate, toCents, usePanel, type LotStatus, type Purchase } from './comun'
import { BotonTitulo, Cabecera, Cifras, GraficoCobros, Nada, Segmentos, largo, usePaginas } from './piezas'

function Caja({ titulo, valor, nota, suma, principal = false }: { titulo: string; valor: number; nota: string; suma: Array<[string, number]>; principal?: boolean }) {
  return <section className={`caja ${principal ? 'caja-principal oscuro' : ''}`}>
    <h2>{titulo}</h2>
    <strong data-menos={valor < 0} style={largo(dinero(valor))}>{dinero(valor)}</strong>
    <p>{nota}</p>
    <details><summary>Ver la cuenta<ChevronDown size={18} aria-hidden="true" /></summary>
      <dl>{suma.map(([texto, monto], i) => <div key={texto}><dt>{texto}</dt><dd className="cifra">{i === 0 && monto >= 0 ? '' : monto < 0 || Object.is(monto, -0) ? '− ' : '+ '}{dinero(Math.abs(monto))}</dd></div>)}<div className="caja-total"><dt>Queda</dt><dd className="cifra">{dinero(valor)}</dd></div></dl>
    </details>
  </section>
}

const LOTE: Record<LotStatus, [string, string]> = { ahora: ['Se vende ahora', 'bien'], espera: ['En espera', 'espera'], vendido: ['Vendido completo', 'quieto'] }
/** Una compra (lote): cuánto costó y cuánto queda por vender. */
export function FilaLote({ lot, conProducto = false }: { lot: Purchase; conProducto?: boolean }) {
  const p = usePanel()
  const vendidas = lot.quantity - lot.remainingQuantity
  const [texto, tono] = LOTE[lotStatus(lot, p.data.purchases)]
  return <li className="fila fila-lote">
    <div className="fila-quien">{conProducto && <strong>{lot.productName}</strong>}<span>{shortDate(lot.createdAt)}{lot.fund === 'reinversion' ? ', con el dinero para reinvertir' : ''}</span>{lot.notes && <span className="fila-nota">{lot.notes}</span>}</div>
    <div className="fila-saldo"><span className="pagado" aria-hidden="true"><i style={{ width: `${lot.quantity > 0 ? Math.round((vendidas / lot.quantity) * 100) : 0}%` }} /></span><span>{vendidas <= 0 ? `Nada vendido todavía, quedan ${lot.remainingQuantity}` : lot.remainingQuantity > 0 ? `Vendidas ${vendidas}, quedan ${lot.remainingQuantity}` : `Se vendieron las ${lot.quantity}`}</span></div>
    <div className="fila-monto"><strong className="cifra">{dinero(lot.totalCost)}</strong><span className="cifra">{lot.quantity} × {dinero(lot.unitCost)}</span></div>
    <div className="fila-hacer"><span className="estado" data-tono={tono}>{texto}</span>{lot.remainingQuantity > 0 && <button type="button" className="btn-icono btn-icono-peligro" onClick={() => p.borrarCompra(lot)} aria-label={vendidas > 0 ? 'Quitar lo que queda de esta compra' : 'Borrar esta compra'} title={vendidas > 0 ? 'Quitar lo que queda' : 'Borrar compra'}><Trash2 size={19} aria-hidden="true" /></button>}</div>
  </li>
}

function Compras() {
  const p = usePanel()
  const { trozo, control, tope } = usePaginas(p.data.purchases, 'compras', 10)
  if (!p.data.purchases.length) return <Nada icono={<Layers size={36} strokeWidth={1.4} aria-hidden="true" />} titulo="Todavía no hay compras" texto="Registra lo que compras para vender y sabrás cuánto ganas con cada producto."><button type="button" className="btn btn-2" onClick={() => p.reponer()}>Registrar compra</button></Nada>
  return <><p className="nota tope" ref={tope}>Al vender, sale primero la compra más vieja de cada producto («Se vende ahora»). Cuando se acaba, sigue la próxima.</p><ul className="filas">{trozo.map((lot) => <FilaLote key={lot.id} lot={lot} conProducto />)}</ul>{control}</>
}
function Gastos() {
  const p = usePanel()
  const { trozo, control, tope } = usePaginas(p.data.expenses, 'gastos', 10)
  if (!p.data.expenses.length) return <Nada icono={<Wallet size={36} strokeWidth={1.4} aria-hidden="true" />} titulo="Todavía no hay gastos" texto="Anota aquí empaques, transporte o lo que retiras para ti."><button type="button" className="btn btn-2" onClick={p.nuevoGasto}>Registrar gasto</button></Nada>
  return <><ul className="filas tope" ref={tope}>{trozo.map((expense) => <li key={expense.id} className="fila fila-gasto">
    <div className="fila-quien"><strong>{expense.description}</strong><span>{shortDate(expense.createdAt)}</span></div>
    <span className="estado" data-tono={expense.type === 'personal' ? 'quieto' : 'curso'}>{expense.type === 'personal' ? 'Personal' : 'Del negocio'}</span>
    <div className="fila-monto"><strong className="cifra">{dinero(expense.amount)}</strong></div>
    <button type="button" className="btn-icono btn-icono-peligro" aria-label={`Borrar el gasto «${expense.description}»`} title="Borrar gasto" onClick={() => p.borrarGasto(expense)}><Trash2 size={19} aria-hidden="true" /></button>
  </li>)}</ul>{control}</>
}

export function Finanzas() {
  const p = usePanel()
  const c = useMemo(() => cuentas(p.data), [p.data])
  const [vista, setVista] = useState<'compras' | 'gastos'>('compras')
  const [ajustes, setAjustes] = useState({ capital: String(c.capitalInicial / 100), porciento: String(c.reinvestPercent) })
  const [guardando, setGuardando] = useState(false)
  const paraMi = 100 - Math.min(100, Math.max(0, Number(ajustes.porciento || 0)))
  const cambio = toCents(ajustes.capital) !== c.capitalInicial || Number(ajustes.porciento || 0) !== c.reinvestPercent
  const guardar = async (event: React.FormEvent) => {
    event.preventDefault(); setGuardando(true)
    await p.run(() => saveContent({ data: { capitalInicial: String(toCents(ajustes.capital)), reinvestPercent: String(Math.min(100, Math.max(0, Math.round(Number(ajustes.porciento || 0))))) } }), 'Configuración guardada.')
    setGuardando(false)
  }
  const ranking = useMemo(() => {
    const suma = new Map<string, { nombre: string; tipo: 'servicios' | 'productos'; monto: number; veces: number }>()
    const poner = (tipo: 'servicios' | 'productos', nombre: string, monto: number, veces: number) => { const clave = tipo + nombre; const antes = suma.get(clave) ?? { nombre, tipo, monto: 0, veces: 0 }; suma.set(clave, { ...antes, monto: antes.monto + monto, veces: antes.veces + veces }) }
    for (const order of c.paidOrders) for (const line of order.items) poner('productos', line.name, line.price * line.quantity, line.quantity)
    for (const item of c.paidAppointments) poner('servicios', item.serviceName, item.price, 1)
    return [...suma.values()].sort((a, b) => b.monto - a.monto).slice(0, 7)
  }, [c])
  return <>
    <Cabecera titulo="Finanzas" detalle="Solo cuentan los pedidos y las citas que ya están pagados.">
      <BotonTitulo icono={<ShoppingCart size={19} aria-hidden="true" />} texto="Registrar venta" corto="Venta" apagado={!p.r.goods.some((product) => product.stock > 0)} alTocar={() => p.vender()} />
      <BotonTitulo segundo icono={<ShoppingBag size={19} aria-hidden="true" />} texto="Registrar compra" corto="Compra" apagado={!p.r.goods.length} alTocar={() => p.reponer()} />
      <BotonTitulo segundo icono={<Wallet size={19} aria-hidden="true" />} texto="Registrar gasto" corto="Gasto" alTocar={p.nuevoGasto} />
    </Cabecera>

    <div className="cajas">
      <Caja principal titulo="Puedes retirar" valor={c.disponibleRetirar} nota={`Tu ${100 - c.reinvestPercent}% de la ganancia${c.gananciaPropia !== 0 ? ', más lo que ganaste con el dinero para reinvertir,' : ''} menos tus gastos personales.`} suma={[[`Tu ${100 - c.reinvestPercent}% de la ganancia del negocio`, c.paraTi], ['Ganancia de tu dinero para reinvertir', c.gananciaPropia], ['Gastos personales', -c.gastosPersonales]]} />
      <Caja titulo="Dinero del negocio" valor={c.capitalDisponible} nota="Lo que hay para comprar mercancía." suma={[['Capital inicial', c.capitalInicial], ['Compras hechas con él', -c.gastadoCapital], ['Recuperado al vender', c.recuperadoCapital], ['Gastos del negocio', -c.gastosNegocio]]} />
      <Caja titulo="Dinero para reinvertir" valor={c.dineroReinvertir} nota={`Tu ${c.reinvestPercent}% de la ganancia, para comprar más mercancía. Lo que ganes con ella es todo tuyo.`} suma={[[`El ${c.reinvestPercent}% de la ganancia del negocio`, c.reinversion], ['Compras hechas con él', -c.gastadoReinv], ['Recuperado al vender', c.recuperadoReinv]]} />
      <Caja titulo="Ganancia" valor={c.gananciaBruta} nota={c.gananciaPropia !== 0 ? `${dinero(c.gananciaNegocio)} del negocio y ${dinero(c.gananciaPropia)} de tu dinero para reinvertir.` : 'De productos y servicios ya pagados.'} suma={[['Productos vendidos', c.ventasProductos], ['Servicios cobrados', c.ventasServicios], ['Lo que costó lo vendido', -c.costoVentas]]} />
    </div>
    <Cifras lista={[
      { titulo: 'Mercancía en existencia', valor: dinero(c.inventoryValue), nota: 'Lo que costó lo que falta por vender' },
      { titulo: 'Te deben', valor: dinero(c.porCobrar), nota: c.porCobrar > 0 ? 'Se suma aquí cuando lo marques «Pagado»' : 'Nadie te debe', ...(c.porCobrar > 0 ? { alTocar: () => p.ir('facturas', 'porcobrar') } : {}) },
    ]} />
    {p.r.uncosted.length > 0 && <div className="aviso-fila"><AlertTriangle size={19} aria-hidden="true" /><p>{p.r.uncosted.length === 1 ? '1 producto tiene' : `${p.r.uncosted.length} productos tienen`} unidades sin compra registrada ({p.r.uncosted.slice(0, 3).map((product) => product.name).join(', ')}): la ganancia sale más alta de lo real.</p><button type="button" className="enlace" onClick={() => p.ir('catalogo', 'sincosto')}>Corregir</button></div>}

    <div className="inicio">
      <div><GraficoCobros inicial="meses" /></div>
      <div><section className="hoja">
        <h2>Lo que más deja</h2>
        {ranking.length ? <><ul className="g-leyenda"><li data-serie="servicios">Servicios</li><li data-serie="productos">Productos</li></ul>
          <ol className="ranking">{ranking.map((item) => <li key={item.tipo + item.nombre}><span>{item.nombre}</span><i data-serie={item.tipo} style={{ width: `${Math.max(2, (item.monto / ranking[0].monto) * 100)}%` }} aria-hidden="true" /><b className="cifra">{dinero(item.monto)}</b><small>{item.tipo === 'servicios' ? cuantos(item.veces, 'cita', 'citas') : cuantos(item.veces, 'vendido', 'vendidos')}</small></li>)}</ol></>
          : <p className="nota">Cuando haya ventas pagadas, aquí verás cuáles dejan más dinero.</p>}
      </section></div>
    </div>

    <section className="hoja">
      <h2>Movimientos<Segmentos nombre="Qué movimientos ver" valor={vista} alCambiar={setVista} opciones={[['compras', <>Compras <b>{p.data.purchases.length}</b></>], ['gastos', <>Gastos <b>{p.data.expenses.length}</b></>]]} /></h2>
      {vista === 'compras' ? <Compras /> : <Gastos />}
    </section>

    <form className="hoja hoja-estrecha" onSubmit={guardar}>
      <h2>Cómo se reparte la ganancia</h2>
      <div className="campos-2">
        <label className="campo"><span>Capital inicial (RD$)</span><input type="number" inputMode="decimal" min={0} step="0.01" value={ajustes.capital} onChange={(event) => setAjustes({ ...ajustes, capital: event.target.value })} /><em>El dinero con que empezó el negocio.</em></label>
        <label className="campo"><span>Parte que se reinvierte (%)</span><input type="number" inputMode="numeric" min={0} max={100} value={ajustes.porciento} onChange={(event) => setAjustes({ ...ajustes, porciento: event.target.value })} /><em>El otro {paraMi}% es para ti.</em></label>
      </div>
      <button className="btn btn-1" disabled={guardando || !cambio}>{guardando ? <Girando texto="Guardando…" /> : 'Guardar configuración'}</button>
    </form>
  </>
}
