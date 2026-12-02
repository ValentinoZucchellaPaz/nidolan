/** Confirmación dentro de la app para acciones destructivas. */
import { useEffect, useRef, useState } from 'react'
import { dismissOnBackdrop } from './dialog'

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: {
  title: string; message: string; confirmLabel: string; onConfirm: () => Promise<unknown>; onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  async function confirm() {
    setBusy(true); setError('')
    try { await onConfirm(); ref.current?.close() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo completar la acción.') }
    finally { setBusy(false) }
  }
  return <dialog ref={ref} onClose={onClose} onCancel={event => { if (busy) event.preventDefault() }} onClick={event => dismissOnBackdrop(event, busy)}>
    <h2>{title}</h2><p>{message}</p>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="dialog-actions"><button className="button subtle" disabled={busy} onClick={() => ref.current?.close()}>Cancelar</button><button className="button danger" disabled={busy} onClick={() => void confirm()}>{busy ? 'Procesando…' : confirmLabel}</button></div>
  </dialog>
}
