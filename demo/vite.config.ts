import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'

const ruta = (archivo: string) => fileURLToPath(new URL(archivo, import.meta.url))

// Igual que el vite.config.ts de la tienda, con dos cambios: la base de datos
// es la de esta computadora y las variables son las ficticias de demo/wrangler.jsonc.
export default defineConfig({
  root: ruta('..'),
  cacheDir: ruta('./.datos/vite'),
  envDir: ruta('.'),
  server: { host: '127.0.0.1', port: 5101, strictPort: true },
  preview: { host: '127.0.0.1', port: 5101, strictPort: true },
  build: { outDir: ruta('./.datos/dist'), emptyOutDir: true },
  resolve: {
    alias: [{ find: /^@neondatabase\/serverless$/, replacement: ruta('./neon-local.ts') }],
  },
  plugins: [
    viteTsConfigPaths({ projects: [ruta('../tsconfig.json')] }),
    tailwindcss(),
    cloudflare({
      configPath: ruta('./wrangler.jsonc'),
      persistState: { path: ruta('./.datos/cloudflare') },
      viteEnvironment: { name: 'ssr' },
    }),
    tanstackStart({ dev: { ssrStyles: { enabled: false } } }),
    viteReact(),
  ],
})
