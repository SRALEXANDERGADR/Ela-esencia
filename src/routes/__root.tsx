import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { GadrDemo } from '@/components/GadrDemo'
import { getPlanInfo } from '@/lib/store'
import { ConfirmarProvider, Marca } from '@/components/ui'
import { BRAND, BRAND_TITLE } from '@/lib/brand'

import baseCss from '../styles/base.css?url'
import demoCss from '../gadr-demo.css?url'

export const Route = createRootRoute({
  // El servidor lee el plan (variable PLAN, ?plan= o cookie) para que la página
  // salga bien desde el principio. Solo cambia al recargar, por eso no se repite
  // en cada navegación.
  loader: () => getPlanInfo(),
  staleTime: Infinity,
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        name: 'theme-color',
        content: '#f6efe2',
      },
      {
        title: BRAND_TITLE,
      },
      {
        name: 'description',
        content: BRAND.description,
      },
      {
        property: 'og:title',
        content: BRAND_TITLE,
      },
      {
        property: 'og:description',
        content: BRAND.shareDescription,
      },
      {
        property: 'og:type',
        content: 'website',
      },
      {
        property: 'og:url',
        content: `${BRAND.site}/`,
      },
      {
        property: 'og:image',
        content: `${BRAND.site}/og-cover.jpg?v=3`,
      },
      {
        property: 'og:image:alt',
        content: BRAND_TITLE,
      },
      {
        name: 'twitter:card',
        content: 'summary_large_image',
      },
      {
        name: 'twitter:title',
        content: BRAND_TITLE,
      },
      {
        name: 'twitter:description',
        content: BRAND.shareDescription,
      },
      {
        name: 'twitter:image',
        content: `${BRAND.site}/og-cover.jpg?v=3`,
      },
    ],
    links: [
      // Las letras se sirven desde la web (licencia libre OFL, en public/fonts).
      { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/cormorant-garamond.woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/jost.woff2', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: baseCss },
      { rel: 'stylesheet', href: demoCss },
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico?v=3' },
      { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png?v=3' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png?v=3' },
      { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicon-48x48.png?v=3' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png?v=3' },
      { rel: 'msapplication-config', href: '/browserconfig.xml' },
    ],
  }),
  component: RootLayout,
  shellComponent: RootDocument,
  // Si algo falla, se muestra un mensaje amable en vez de una pantalla en
  // blanco. El error real queda en los logs de Cloudflare.
  errorComponent: () => <ErrorScreen title="No pudimos cargar la página" text="Hubo un problema de conexión. Vuelve a intentarlo en un momento." retry />,
  notFoundComponent: () => <ErrorScreen title="Esta página no existe" text="Puede que el enlace esté incompleto o que la página se haya movido." />,
})

function RootLayout() {
  const { plan, demo } = Route.useLoaderData()
  // La barra de la demo va ANTES del resto para guardar la cookie del plan antes
  // de que la página pida datos al servidor. Solo sale con PLAN = "demo".
  return <>
    <GadrDemo plan={plan} demo={demo} web={BRAND.name} />
    <ConfirmarProvider><Outlet /></ConfirmarProvider>
  </>
}

function ErrorScreen({ title, text, retry = false }: { title: string; text: string; retry?: boolean }) {
  return (
    <main className="pantalla-error">
      <div>
        <Marca />
        <h1>{title}</h1>
        <p>{text}</p>
        {retry && <button type="button" className="btn btn-1" onClick={() => window.location.reload()}>Intentar de nuevo</button>}
        <a className={retry ? 'enlace enlace-alto' : 'btn btn-1'} href="/">Ir a la tienda</a>
      </div>
    </main>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
