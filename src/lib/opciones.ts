// Opciones de un producto: una misma tarjeta con varias formas de comprarlo
// (el set completo o solo el jabón, 100 g o 200 g…), cada una con su precio, sus
// unidades y, si se quiere, su foto. Lo usan la tienda, el panel y el servidor.
//
// Se guardan en `products.options`. Con opciones, `products.price` es el precio
// de la PRIMERA y `products.stock` la suma de todas: no escribirlos por separado.

/** `cost` solo lo reciben el servidor y el panel, nunca la tienda. */
export type Opcion = { id: number; name: string; price: number; stock: number; image: string; cost?: number }

export const MIN_OPCIONES = 2
export const MAX_OPCIONES = 12

type ConOpciones = { price: number; stock: number; options?: Opcion[] }

/** Lo que de verdad se vende: un producto sin opciones, o una de ellas. */
export type Escogido = { optionId?: number; optionName?: string; baseName?: string }

/** «Set de regalo: solo el jabón», para pedidos, facturas y avisos. */
export const nombreConOpcion = (producto: string, opcion?: string | null) => (opcion ? `${producto}: ${opcion}` : producto)

/** Identifica lo que se vende en la bolsa y en las ventas: «6» o «6-14». */
export const claveDe = (productId: number, optionId?: number | null) => (optionId ? `${productId}-${optionId}` : String(productId))

/** La opción de una línea: null si el producto no tiene opciones, undefined si
 * esa ya no existe. Las líneas de antes de que hubiera opciones van a la primera. */
export const opcionDe = (options: Opcion[] | undefined, optionId?: number | null) => (!options?.length ? null : optionId ? options.find((option) => option.id === optionId) : options[0])

export function conOpcion<T extends ConOpciones & { id: number; name: string; image: string; originalPrice: number }>(product: T, option: Opcion): T & Escogido {
  return { ...product, options: undefined, optionId: option.id, optionName: option.name, baseName: product.name, name: nombreConOpcion(product.name, option.name), price: option.price, originalPrice: 0, stock: option.stock, image: option.image || product.image }
}

/** Las opciones que se pueden escoger por su foto. Sin foto propia usan la
 * principal; si dos quedarían con la misma, la foto no dice cuál es cuál y se
 * escoge por el nombre. */
export function opcionesConFoto(product: { image: string; options?: Opcion[] }): Opcion[] {
  const lista = (product.options ?? []).map((option) => ({ ...option, image: option.image || product.image }))
  return lista.every((option) => option.image) && new Set(lista.map((option) => option.image)).size === lista.length ? lista : []
}

/** Las que se pueden comprar ahora; si no queda ninguna, todas. */
const aLaVenta = (product: ConOpciones) => { const hay = (product.options ?? []).filter((option) => option.stock > 0); return hay.length ? hay : product.options ?? [] }
/** El precio más bajo al que se consigue ahora mismo. */
export const precioMenor = (product: ConOpciones) => (product.options?.length ? Math.min(...aLaVenta(product).map((option) => option.price)) : product.price)
/** Si sus opciones tienen precios distintos, se dice «Desde». */
export const variosPrecios = (product: ConOpciones) => new Set(aLaVenta(product).map((option) => option.price)).size > 1
/** Unidades de lo que menos queda: avisa aunque las otras opciones tengan de sobra. */
export const menosQueda = (product: ConOpciones) => (product.options?.length ? Math.min(...product.options.map((option) => option.stock)) : product.stock)
