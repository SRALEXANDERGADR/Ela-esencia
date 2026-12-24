// Catálogo: servicios y productos (estos, con su foto sobre la repisa).
import { useMemo, useState } from 'react'
import { AlertTriangle, Layers, Pencil, PlusCircle, ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react'
import { NOMBRE_PLAN, planMinimo, type Funcion } from '@/lib/plan'
import { IconoProducto, IconoServicio } from '../ui'
import { precioMenor, variosPrecios } from '@/lib/opciones'
import { LOW_STOCK, coincide, cuantos, dinero, duracion, quedaPoco, usePanel, type Product } from './comun'
import { BotonTitulo, BuscarEnLista, Cabecera, Candado, Filtros, Menu, Mini, Nada, Orden, Segmentos, usePaginas, type Accion } from './piezas'

type Tipo = 'servicio' | 'producto'

function Visible({ product }: { product: Product }) {
  const p = usePanel()
  return <button type="button" role="switch" aria-checked={product.active} className="interruptor" onClick={() => p.alternarVisible(product)} aria-label={`${product.name}: visible en la tienda`}><i aria-hidden="true" /><span>{product.active ? 'Visible' : 'Oculto'}</span></button>
}

function FilaArticulo({ product }: { product: Product }) {
  const p = usePanel()
  const { can, demo } = p
  const servicio = product.kind === 'servicio'
  const opciones = product.options ?? []
  const pocas = opciones.filter((option) => option.stock <= LOW_STOCK)
  const sinCosto = p.r.uncosted.some((item) => item.id === product.id)
  const compras = p.data.purchases.filter((purchase) => purchase.productId === product.id).length
  const margen = product.price > 0 && product.cost > 0 ? Math.round(((product.price - product.cost) / product.price) * 100) : null
  // Lo que el plan no trae sale con su candado solo en la demo.
  const segunPlan = (funcion: Funcion, accion: Exclude<Accion, false | null | undefined>): Accion => can(funcion) ? accion : demo ? { ...accion, apagada: true, nota: `Plan ${NOMBRE_PLAN[planMinimo(funcion)]}` } : null
  return <li className="fila fila-articulo" data-tipo={product.kind} data-cerrada={!product.active}>
    <Mini product={product} />
    <div className="fila-quien">
      <button type="button" className="fila-abrir" onClick={() => p.editarArticulo(product)}>{product.name}</button>
      <span>{product.category}{opciones.length > 0 && `, ${opciones.length} opciones`}{product.featured ? ', destacado' : ''}</span>
    </div>
    <div className="fila-precio">{!opciones.length && product.originalPrice > product.price && product.price > 0 && <s className="cifra">{dinero(product.originalPrice)}</s>}<strong className="cifra">{variosPrecios(product) && <small>Desde </small>}{product.price > 0 ? dinero(precioMenor(product)) : 'A consultar'}</strong></div>
    <div className="fila-datos">
      {servicio ? <span>{duracion(product.durationMinutes)}{can('retoque') && product.guaranteeDays > 0 ? `, retoque ${product.guaranteeDays} días` : ''}</span> : <>
        {can('existencia') && <span className="estado" data-tono={product.stock === 0 ? 'peligro' : product.stock <= LOW_STOCK ? 'espera' : 'bien'}>{product.stock === 0 ? 'Agotado' : cuantos(product.stock, 'unidad', 'unidades')}</span>}
        {can('existencia') && product.stock > 0 && pocas.length > 0 && <span className="alerta-texto">{pocas.slice(0, 2).map((option) => `${option.name}: ${option.stock === 0 ? 'agotada' : option.stock === 1 ? 'queda 1' : `quedan ${option.stock}`}`).join('. ')}{pocas.length > 2 && ` y ${pocas.length - 2} más`}</span>}
        {can('lotes') && (sinCosto ? <span className="alerta-texto">Sin costo registrado</span> : !opciones.length && product.cost > 0 && <span>Cuesta {dinero(product.cost)}{margen !== null && `, ganas ${margen}%`}</span>)}
      </>}
    </div>
    <div className="fila-hacer">
      <Visible product={product} />
      {!servicio && can('lotes') && <button type="button" className="btn btn-2 btn-ch" onClick={() => p.reponer(product)}>Reponer</button>}
      <button type="button" className="btn btn-3 btn-ch" onClick={() => p.editarArticulo(product)}><Pencil size={16} aria-hidden="true" />Editar</button>
      <Menu nombre={`Más acciones de ${product.name}`} acciones={[
        { texto: 'Editar', icono: <Pencil size={18} />, alTocar: () => p.editarArticulo(product) },
        !servicio && segunPlan('lotes', { texto: 'Reponer', icono: <ShoppingBag size={18} />, alTocar: () => p.reponer(product) }),
        !servicio && segunPlan('ventaFuera', { texto: 'Registrar una venta', icono: <ShoppingCart size={18} />, apagada: product.stock <= 0, nota: product.stock <= 0 ? 'Está agotado' : undefined, alTocar: () => p.vender(product) }),
        !servicio && segunPlan('lotes', { texto: 'Ver sus compras', icono: <Layers size={18} />, apagada: !compras, nota: compras ? undefined : 'Todavía no tiene', alTocar: () => p.verCompras(product) }),
        { texto: can('papelera') ? 'Enviar a la papelera' : 'Borrar', icono: <Trash2 size={18} />, peligro: true, alTocar: () => p.borrarArticulo(product) },
      ]} />
    </div>
  </li>
}

export function Catalogo({ filtroInicial }: { filtroInicial: string }) {
  const p = usePanel()
  const { can, demo } = p
  const { services, goods, uncosted } = p.r
  const [tipo, setTipo] = useState<Tipo>(filtroInicial && filtroInicial !== 'servicio' ? 'producto' : 'servicio')
  const [filtro, setFiltro] = useState(['servicio', 'producto', ''].includes(filtroInicial) ? '' : filtroInicial)
  const [busca, setBusca] = useState('')
  const [orden, setOrden] = useState('nuevos')
  const sinCosto = useMemo(() => new Set(uncosted.map((product) => product.id)), [uncosted])
  const pasa = (product: Product, id: string) => id === 'agotados' ? product.stock === 0 : id === 'bajo' ? product.stock > 0 && quedaPoco(product) : id === 'sincosto' ? sinCosto.has(product.id) : id === 'ocultos' ? !product.active : true
  const todos = tipo === 'servicio' ? services : goods
  const lista = useMemo(() => {
    const rows = todos.filter((product) => pasa(product, filtro) && coincide(busca, product.name, product.category, ...(product.options ?? []).map((option) => option.name)))
    if (orden === 'nombre') return [...rows].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    if (orden === 'precio') return [...rows].sort((a, b) => precioMenor(b) - precioMenor(a))
    if (orden === 'menos') return [...rows].sort((a, b) => a.stock - b.stock)
    return rows
  }, [todos, filtro, busca, orden, sinCosto])
  const { trozo, control, tope } = usePaginas(lista, tipo + filtro + busca + orden)
  const cuenta = (id: string) => todos.filter((product) => pasa(product, id)).length
  const opcion = (id: string, texto: string, sale = true): [string, string, number] | false => sale && (cuenta(id) > 0 || filtro === id) && [id, texto, cuenta(id)]
  const conExistencia = tipo === 'producto' && can('existencia')
  const nuevo = () => p.nuevoArticulo(tipo)
  return <>
    <Cabecera titulo="Catálogo" detalle="Lo que se ve y se vende en tu tienda.">
      {can('lotes') && tipo === 'producto' && <BotonTitulo segundo icono={<ShoppingBag size={19} aria-hidden="true" />} texto="Registrar compra" corto="Compra" apagado={!goods.length} alTocar={() => p.reponer()} />}
      <BotonTitulo icono={<PlusCircle size={19} aria-hidden="true" />} texto={tipo === 'servicio' ? 'Nuevo servicio' : 'Nuevo producto'} corto="Nuevo" alTocar={nuevo} />
    </Cabecera>
    <Segmentos nombre="Qué ver" valor={tipo} alCambiar={(nuevoTipo) => { setTipo(nuevoTipo); setFiltro(''); if (orden === 'menos') setOrden('nuevos') }} opciones={[['servicio', <><IconoServicio size={20} />Servicios <b>{services.length}</b></>], ['producto', <><IconoProducto size={20} />Productos <b>{goods.length}</b></>]]} />
    {tipo === 'producto' && demo && !can('lotes') && <div className="candados"><Candado funcion="ventaFuera" texto="Registrar ventas por fuera" /><Candado funcion="lotes" texto="Registrar compras y costos" /></div>}
    <div className="herramientas tope" ref={tope}>
      <Filtros nombre="Filtrar el catálogo" valor={filtro} alCambiar={setFiltro} opciones={[['', 'Todos', todos.length], opcion('agotados', 'Agotados', conExistencia), opcion('bajo', 'Quedan pocas', conExistencia), opcion('sincosto', 'Sin costo', tipo === 'producto' && can('lotes')), opcion('ocultos', 'Ocultos')]} />
      <div className="buscar-orden">
        <BuscarEnLista texto="Nombre o categoría" valor={busca} alCambiar={setBusca} />
        <Orden valor={orden} alCambiar={setOrden} opciones={[['nuevos', 'Más nuevos'], ['nombre', 'Nombre'], ['precio', 'Mayor precio'], ...(conExistencia ? [['menos', 'Menos unidades'] as [string, string]] : [])]} />
      </div>
    </div>
    {tipo === 'producto' && can('lotes') && uncosted.length > 0 && (filtro === 'sincosto'
      ? <p className="aviso-suave">Para corregirlo: toca «Editar», pon las unidades en 0 y guarda. Después toca «Reponer» y registra cuántas tienes y a cuánto te salió cada una.</p>
      : <div className="aviso-fila"><AlertTriangle size={19} aria-hidden="true" /><p>{sinCosto.size === 1 ? '1 producto tiene' : `${sinCosto.size} productos tienen`} unidades sin una compra registrada: su costo cuenta como RD$0 y la ganancia sale más alta de lo real.</p><button type="button" className="enlace" onClick={() => setFiltro('sincosto')}>Ver cuáles</button></div>)}
    {lista.length > 0 && <div className="hoja">
      <div className="filas-cabeza fila-articulo" data-tipo={tipo} aria-hidden="true"><span /><span>{tipo === 'servicio' ? 'Servicio' : 'Producto'}</span><span>Precio</span><span>{tipo === 'servicio' ? 'Duración' : can('existencia') ? 'Existencia' : ''}</span><span>En la tienda</span></div>
      <ul className="filas">{trozo.map((product) => <FilaArticulo key={product.id} product={product} />)}</ul>
    </div>}
    {control}
    {!lista.length && <Nada icono={tipo === 'servicio' ? <IconoServicio size={40} /> : <IconoProducto size={40} />} titulo={busca || filtro ? 'Nada en esta lista' : tipo === 'servicio' ? 'Todavía no hay servicios' : 'Todavía no hay productos'} texto={busca || filtro ? 'Prueba con otro nombre o quita el filtro.' : 'Crea el primero con su foto y su precio. Se ve en la tienda al guardarlo.'}>
      {busca || filtro ? <button type="button" className="btn btn-2" onClick={() => { setBusca(''); setFiltro('') }}>Ver todos</button> : <button type="button" className="btn btn-1" onClick={nuevo}>{tipo === 'servicio' ? 'Crear servicio' : 'Crear producto'}</button>}
    </Nada>}
  </>
}
