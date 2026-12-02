/** Formulario pequeño para una acción concreta sobre un elemento. */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { DriveListing, Entry } from '../api/types'
import { dismissOnBackdrop } from '../components/dialog'
import type { EntryAction } from './EntryMenu'

type EditAction = Extract<EntryAction, 'rename' | 'tags' | 'move'>
const titles = { rename: 'Renombrar', tags: 'Editar etiquetas', move: 'Mover a' }

export function EntryEditDialog({ entry, action, destinations, onClose, onChanged }: {
  entry: Entry; action: EditAction; destinations: DriveListing['destinations']; onClose: () => void; onChanged: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(entry.name)
  const [tags, setTags] = useState(entry.tags.join(', '))
  const [destination, setDestination] = useState(entry.parent_id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    const id = encodeURIComponent(entry.id ?? '')
    try {
      if (action === 'rename') await api<void>(`/nodes/${id}/name`, 'PUT', { name })
      if (action === 'tags') await api<void>(`/nodes/${id}/tags`, 'PUT', { tags: tags.split(',').map(tag => tag.trim()).filter(Boolean) })
      if (action === 'move') await api<void>(`/nodes/${id}/parent`, 'PUT', { parent_id: destination || null })
      onChanged(); ref.current?.close()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar el cambio.') }
    finally { setBusy(false) }
  }
  return <dialog ref={ref} onClose={onClose} onCancel={event => { if (busy) event.preventDefault() }} onClick={event => dismissOnBackdrop(event, busy)}>
    <form onSubmit={event => void submit(event)}><h2>{titles[action]}</h2><p className="dialog-subject">{entry.name}</p>
      {action === 'rename' && <label>Nuevo nombre<input autoFocus value={name} onChange={event => setName(event.target.value)} required maxLength={255} /></label>}
      {action === 'tags' && <><label>Etiquetas<input autoFocus value={tags} onChange={event => setTags(event.target.value)} maxLength={330} placeholder="trabajo, importante" /></label><p className="hint">Separá las etiquetas con comas (hasta 10).</p></>}
      {action === 'move' && <label>Destino<select value={destination} onChange={event => setDestination(event.target.value)}><option value="">Raíz de Mi Drive</option>{destinations.filter(folder => folder.id !== entry.id).map(folder => <option key={folder.id} value={folder.id}>{folder.label}</option>)}</select></label>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button subtle" disabled={busy} onClick={() => ref.current?.close()}>Cancelar</button><button className="button primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : action === 'move' ? 'Mover' : 'Guardar'}</button></div>
    </form>
  </dialog>
}
