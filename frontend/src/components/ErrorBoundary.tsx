/** Recuperación visible ante un error inesperado al dibujar React. */
import { Component, type ErrorInfo, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Error de interfaz', error, info.componentStack) }
  render() {
    if (this.state.failed) return <main className="login-page"><section className="login-panel" role="alert"><h1>Algo salió mal</h1><p>No se pudo mostrar esta pantalla.</p><button className="button primary" onClick={() => window.location.reload()}>Recargar</button></section></main>
    return this.props.children
  }
}
