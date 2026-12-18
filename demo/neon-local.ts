// Reemplazo de @neondatabase/serverless en la prueba local: usa el mismo
// controlador, pero manda cada consulta al servidor de esta computadora
// (demo/base-de-datos.mjs) en lugar de a Neon. Solo lo carga demo/vite.config.ts.
import { neonConfig, types } from '../node_modules/@neondatabase/serverless/index.mjs'

neonConfig.fetchEndpoint = () => 'http://127.0.0.1:5199/sql'

// drizzle-orm pide las fechas como texto y las lee en hora universal. En la
// prueba local esa indicación puede caer en otra copia del controlador, y
// entonces las fechas salían con cuatro horas de más. Se repite aquí para que
// la prueba muestre las mismas horas que la tienda real.
for (const tipo of [1184, 1114, 1082, 1186, 1231, 1115, 1185, 1187, 1182]) types.setTypeParser(tipo, (valor: string) => valor)

export * from '../node_modules/@neondatabase/serverless/index.mjs'
