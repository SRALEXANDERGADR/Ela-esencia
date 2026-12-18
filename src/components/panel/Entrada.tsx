// Entrada al panel: la misma contraseña de siempre (la revisa el servidor).
import { useState } from 'react'
import { AlertTriangle, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { Foto, Girando, Marca } from '../ui'

export function Entrada({ alEntrar, error, ocupado }: { alEntrar: (event: React.FormEvent<HTMLFormElement>) => void; error: string; ocupado: boolean }) {
  const [ver, setVer] = useState(false)
  return <main className="entrada-panel">
    <a className="enlace enlace-alto entrada-volver" href="/"><ArrowLeft size={18} aria-hidden="true" />Volver a la tienda</a>
    <div className="entrada-arco" aria-hidden="true"><span><Foto src="/catalogo/portada-facial.jpg" alt="" sizes="(max-width: 899px) 150px, 420px" urgente /></span></div>
    <div className="entrada-caja">
      <Marca nombre={BRAND.name} />
      <h1>Panel de administración</h1>
      <form className="formulario" onSubmit={alEntrar}>
        <div className="campo">
          <label htmlFor="clave-panel" className="campo-titulo">Contraseña</label>
          <div className="campo-clave"><input id="clave-panel" className="entrada" required type={ver ? 'text' : 'password'} name="password" autoComplete="current-password" autoFocus aria-invalid={!!error || undefined} aria-describedby={error ? 'error-entrada' : undefined} />
            <button type="button" className="btn-icono" aria-label={ver ? 'Ocultar la contraseña' : 'Ver la contraseña'} aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button></div>
        </div>
        {error && <p className="aviso-error" id="error-entrada" role="alert"><AlertTriangle size={18} aria-hidden="true" />{error}</p>}
        <button className="btn btn-1 btn-ancho" disabled={ocupado} data-ocupado={ocupado}>{ocupado ? <Girando texto="Entrando…" /> : 'Entrar'}</button>
      </form>
    </div>
  </main>
}
export const Preparando = ({ texto }: { texto: string }) => <main className="preparando" role="status"><Marca nombre={BRAND.name} /><p><Girando texto={texto} /></p></main>
