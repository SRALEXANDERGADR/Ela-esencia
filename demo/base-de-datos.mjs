// Base de datos de la prueba: PostgreSQL completo dentro de esta computadora
// (PGlite), con la misma forma de responder que usa Neon por internet.
// Escucha solo en 127.0.0.1 y guarda todo en demo/.datos/base.
import { createServer } from 'node:http'
import { readdirSync, readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { sembrar } from './datos-ficticios.mjs'

const PUERTO = 5199
const carpeta = fileURLToPath(new URL('./.datos/base', import.meta.url))
const migraciones = fileURLToPath(new URL('../db/migrations/', import.meta.url))

// Neon manda y recibe los valores como texto; así el controlador los convierte igual que en producción.
const comoTexto = Object.fromEntries(Array.from({ length: 6000 }, (_, oid) => [oid, (valor) => valor]))

export async function iniciarBase({ reiniciar = false } = {}) {
  mkdirSync(carpeta, { recursive: true })
  const db = new PGlite(carpeta)
  await db.waitReady
  if (reiniciar) await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  const { rows } = await db.query("select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = 'products'")
  if (!rows[0].n) {
    for (const archivo of readdirSync(migraciones).filter((f) => f.endsWith('.sql')).sort()) {
      await db.exec(readFileSync(migraciones + archivo, 'utf8'))
    }
    // Lo que en producción se agregó después de esa migración.
    await db.exec(`
      ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at timestamp;
      ALTER TABLE customers ADD COLUMN IF NOT EXISTS deleted_at timestamp;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS deleted_at timestamp;
      ALTER TABLE appointments ADD COLUMN IF NOT EXISTS deleted_at timestamp;
      ALTER TABLE invoices ADD COLUMN IF NOT EXISTS deleted_at timestamp;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS cost integer NOT NULL DEFAULT 0;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS original_price integer NOT NULL DEFAULT 0;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS options jsonb NOT NULL DEFAULT '[]'::jsonb;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS guarantee_days integer NOT NULL DEFAULT 0;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS access_token text NOT NULL DEFAULT '';
      ALTER TABLE appointments ADD COLUMN IF NOT EXISTS access_token text NOT NULL DEFAULT '';
      ALTER TABLE appointments ADD COLUMN IF NOT EXISTS guarantee_days integer NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS image_trash (id serial PRIMARY KEY, path text NOT NULL, url text NOT NULL, reason text NOT NULL DEFAULT '', deleted_at timestamp NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS purchases (id serial PRIMARY KEY, product_id integer NOT NULL, product_name text NOT NULL, fund text NOT NULL DEFAULT 'capital', quantity integer NOT NULL, unit_cost integer NOT NULL, total_cost integer NOT NULL, remaining_quantity integer NOT NULL, notes text NOT NULL DEFAULT '', created_at timestamp NOT NULL DEFAULT now());
      ALTER TABLE purchases ADD COLUMN IF NOT EXISTS option_id integer NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS expenses (id serial PRIMARY KEY, type text NOT NULL DEFAULT 'negocio', description text NOT NULL, amount integer NOT NULL, created_at timestamp NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS push_subscriptions (id serial PRIMARY KEY, endpoint text NOT NULL UNIQUE, p256dh text NOT NULL, auth text NOT NULL, label text NOT NULL DEFAULT '', created_at timestamp NOT NULL DEFAULT now());
    `)
    await sembrar(db)
    console.log('Base de datos de prueba creada con datos ficticios.')
  }

  const ejecutar = async (cliente, { query, params = [] }, enArreglo) => {
    const r = await cliente.query(query, params, { rowMode: enArreglo ? 'array' : 'object', parsers: comoTexto, serializers: comoTexto })
    return {
      command: query.trim().split(/\s+/)[0].toUpperCase(),
      rowCount: r.affectedRows || r.rows.length,
      fields: r.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })),
      rows: r.rows,
      rowAsArray: enArreglo,
    }
  }

  const servidor = createServer(async (peticion, respuesta) => {
    const partes = []
    for await (const parte of peticion) partes.push(parte)
    const enArreglo = peticion.headers['neon-array-mode'] === 'true'
    respuesta.setHeader('content-type', 'application/json')
    try {
      const cuerpo = JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')
      const datos = cuerpo.queries
        ? { results: await db.transaction(async (tx) => { const lista = []; for (const q of cuerpo.queries) lista.push(await ejecutar(tx, q, enArreglo)); return lista }) }
        : await ejecutar(db, cuerpo, enArreglo)
      respuesta.end(JSON.stringify(datos))
    } catch (error) {
      respuesta.statusCode = 400
      respuesta.end(JSON.stringify({ message: error.message, code: error.code, severity: error.severity, detail: error.detail }))
    }
  })
  await new Promise((listo, fallo) => { servidor.once('error', fallo); servidor.listen(PUERTO, '127.0.0.1', listo) })
  console.log(`Base de datos de prueba lista en 127.0.0.1:${PUERTO}`)
  return { db, servidor }
}
