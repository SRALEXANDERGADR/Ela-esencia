# Inventario, opciones y Finanzas

Lee esto antes de tocar existencias, lotes, opciones de un producto, compras, gastos o las cuentas.

## Inventario por lotes (FIFO) y Finanzas (igual que JB Tech Store)

- **Compras por lotes** (tabla `purchases`, creada por `ensureSchema()`): cada «Reponer» crea un lote con su costo y con qué dinero se pagó (`fund`: 'capital' o 'reinversion'). Al vender (pedido de la tienda, venta por fuera o reactivar un pedido) sale primero del lote más viejo con unidades (`takeStock`/`consumeFifoCost`). Cancelar o borrar un pedido devuelve las unidades a sus lotes (`returnStock`). Cada línea del pedido guarda `cost` (por unidad) y, si aplica, `reinvCost`/`reinvQty`.
- `products.cost` = costo del próximo lote que se vende (lo pone el sistema). `products.original_price` = precio de antes (tachado en la tienda). **La tienda pública nunca recibe `cost`.**
- Un producto nuevo empieza en 0 y al guardarlo se abre «Reponer». Las existencias viejas sin lote salen como "Sin costo registrado" (su costo cuenta como 0).
- **Venta por fuera** (`recordManualSale`): crea un pedido `VTA-…` (Entregado) con su factura, y el abono si ya pagaron.
- **Gastos** (tabla `expenses`): 'negocio' o 'personal'.
- **Finanzas** (en `AdminPanel.tsx`): cuentan pedidos y citas "Pagado" no cancelados (las citas no tienen costo). Mismas fórmulas que JB: Dinero del negocio = capital inicial − compras con dinero del negocio + (costo de lo vendido − recuperado de reinversión) − gastos del negocio; Dinero para reinvertir = % de la ganancia del negocio − compras con ese dinero + lo recuperado; Puedes retirar = el resto de la ganancia + ganancia propia de la reinversión − gastos personales. `capitalInicial` y `reinvestPercent` están en `content` (privados).
- El crédito "GADR Net" del pie usa el mismo estilo oficial que JB (letra recta, "Net" en #9FAD90, punto #B2603C).

## Opciones de un producto (diciembre de 2026, pedido por el dueño)

Un producto puede tener de 2 a 12 opciones en la misma tarjeta, cada una con su nombre, precio, unidades y foto opcional: el set completo o solo el jabón; 100 ml o 200 ml. Función `opciones`, desde el plan Profesional. Los servicios no llevan opciones.

- **Datos**: columnas `products.options` (jsonb) y `purchases.option_id` (0 = sin opciones), que crea sola `ensureSchema()`, y `orders.items[].optionId`. Con opciones, `products.price` y `products.cost` son los de la primera y `products.stock` la suma: no escribirlos por separado.
- **Código compartido**: `src/lib/opciones.ts`. La bolsa, los pedidos y las compras usan la clave del producto o de su opción (`claveDe`: «6» o «6-14»). En pedidos, facturas y WhatsApp el nombre queda «Producto: opción».
- **Unidades y lotes**: cada opción lleva su cuenta, sus compras y su costo. Vender el set no descuenta los sueltos. Las unidades se cambian con `changeStock`, que toca solo esa opción en la misma consulta. Al agregar opciones a un producto que ya existía, la primera se queda con sus unidades y sus compras; una opción con unidades compradas sin vender no se puede quitar.
- **Una sola foto principal por producto, como JB Tech Store**: las demás van en las opciones. La foto manda: tocar una miniatura, deslizar o usar la flecha escoge esa opción y cambian solos el nombre, el precio, las unidades y el botón. La opción sin foto usa la principal. Las fotos que un producto tuviera de antes no salen en la tienda y el panel las conserva hasta que se borren a propósito.
- **Tienda**: la tarjeta dice «Desde RD$…» y «Elegir»; si las opciones se distinguen por su foto (`opcionesConFoto`), se escoge tocándola ahí mismo y el botón pasa a «Agregar». **Panel**: «Agregar opciones con otro precio» en el producto; «Reponer» y «Registrar venta» preguntan cuál (`r.vendibles`).
- **Plan Básico**: se ve y se edita solo la primera opción. Las demás no se borran y vuelven al subir de plan.
