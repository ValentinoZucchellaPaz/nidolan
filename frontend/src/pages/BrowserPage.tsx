/** Explorador compartido por Mi Drive y carpetas vinculadas. */
import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, uploadFiles } from '../api/client'
import type { DriveListing, Entry, SourceListing } from '../api/types'
import { EntryList } from '../components/EntryList'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { dismissOnBackdrop } from '../components/dialog'
import { EntryEditDialog } from '../features/EntryEditDialog'
import type { EntryAction } from '../features/EntryMenu'

function sourceUrl(id: string, path: string) {
  return `/sources/${encodeURIComponent(id)}/${path.split('/').filter(Boolean).map(encodeURIComponent).join('/')}`
}

export function BrowserPage({ managed }: { managed: boolean }) {
  const { folderId, sourceId } = useParams()
  const relative = useParams()['*'] ?? ''
  const [params, setParams] = useSearchParams()
  const sort = params.get('sort') === 'date' ? 'date' : 'name'
  const view = params.get('view') === 'grid' ? 'grid' : 'list'
  const [listing, setListing] = useState<DriveListing | SourceListing | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [pending, setPending] = useState<{ entry: Entry; action: EntryAction } | null>(null)
  const [folderName, setFolderName] = useState('')
  const [dialogError, setDialogError] = useState('')
  const [uploadStatus, setUploadStatus] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [pickerDragging, setPickerDragging] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const dragDepth = useRef(0)
  const folderDialog = useRef<HTMLDialogElement>(null)
  const uploadDialog = useRef<HTMLDialogElement>(null)
  const uploadInput = useRef<HTMLInputElement>(null)
  const requestId = useRef(0)
  const [creating, setCreating] = useState(false)

  const refresh = useCallback(async () => {
    const current = ++requestId.current
    setLoading(true); setError('')
    try {
      const path = managed ? `/drive${folderId ? `/${encodeURIComponent(folderId)}` : ''}?sort=${sort}`
        : `/sources/${encodeURIComponent(sourceId ?? '')}/entries?path=${encodeURIComponent(relative)}&sort=${sort}`
      const result = await api<DriveListing | SourceListing>(path)
      if (current === requestId.current) setListing(result)
    } catch (cause) { if (current === requestId.current) { setError(cause instanceof Error ? cause.message : 'No se pudo abrir la carpeta.'); setListing(null) } }
    finally { if (current === requestId.current) setLoading(false) }
  }, [managed, folderId, sourceId, relative, sort])
  useEffect(() => { setListing(null); void refresh(); setFilter(''); setUploadStatus(''); return () => { requestId.current++ } }, [refresh])

  async function createFolder(event: FormEvent) {
    event.preventDefault(); setDialogError(''); setCreating(true)
    try {
      await api('/folders', 'POST', { name: folderName, parent_id: folderId ?? null })
      folderDialog.current?.close(); setFolderName(''); await refresh()
    } catch (cause) { setDialogError(cause instanceof Error ? cause.message : 'No se pudo crear la carpeta.') }
    finally { setCreating(false) }
  }
  async function sendUploads(files: FileList | File[], fromDialog = false) {
    if (!files.length) return
    setUploading(true); setProgress(0); setUploadStatus(''); setUploadError('')
    try {
      const result = await uploadFiles(files, folderId ?? null, setProgress)
      const message = `Se subieron ${result.uploaded.length} archivo${result.uploaded.length === 1 ? '' : 's'}.${result.failed.length ? ` ${result.failed.length} no se pudieron subir: ${result.failed.map(item => `${item.name} (${item.detail})`).join(', ')}` : ''}`
      if (fromDialog && !result.uploaded.length) setUploadError(message)
      else { setUploadStatus(message); uploadDialog.current?.close() }
      if (result.uploaded.length) await refresh()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo subir el archivo.'
      if (fromDialog) setUploadError(message); else setUploadStatus(message)
    }
    finally { setUploading(false) }
  }
  function filesDragged(event: DragEvent) { return managed && !uploading && !uploadDialog.current?.open && event.dataTransfer.types.includes('Files') }
  function enterPage(event: DragEvent) {
    if (!filesDragged(event)) return
    event.preventDefault(); dragDepth.current++; setDragging(true)
  }
  function leavePage(event: DragEvent) {
    if (!filesDragged(event)) return
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (!dragDepth.current) setDragging(false)
  }
  function dropOnPage(event: DragEvent) {
    if (!filesDragged(event)) return
    event.preventDefault(); dragDepth.current = 0; setDragging(false)
    void sendUploads(event.dataTransfer.files)
  }
  function updateQuery(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value); setParams(next)
  }
  async function handleAction(entry: Entry, action: EntryAction) {
    if (action !== 'favorite') { setPending({ entry, action }); return }
    try { await api<void>(`/nodes/${encodeURIComponent(entry.id ?? '')}/favorite`, 'PUT', { favorite: !entry.favorite }); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cambiar el favorito.') }
  }

  const drive = managed && listing && 'folder' in listing ? listing as DriveListing : null
  const source = !managed && listing && 'source' in listing ? listing as SourceListing : null
  const title = drive?.folder.name ?? source?.breadcrumbs.at(-1)?.name ?? source?.source.name ?? 'Ubicación'
  const crumbs = managed ? drive?.breadcrumbs.map(item => ({ name: item.name, url: item.id ? `/drive/${item.id}` : '/drive' }))
    : source?.breadcrumbs.map(item => ({ name: item.name, url: sourceUrl(sourceId ?? '', item.path ?? '') }))
  const entries = (drive ?? source)?.entries ?? []
  const visible = entries.filter(entry => entry.name.toLocaleLowerCase().includes(filter.toLocaleLowerCase()))
  const parentUrl = crumbs && crumbs.length > 1 ? crumbs[crumbs.length - 2].url : '/'
  const shownCrumbs = crumbs && crumbs.length > 3 ? [crumbs[0], null, ...crumbs.slice(-2)] : crumbs

  return <div className="browser-page" onDragEnter={enterPage} onDragLeave={leavePage} onDragOver={event => { if (filesDragged(event)) event.preventDefault() }} onDrop={dropOnPage}>
    {dragging && <div className="page-drop-indicator" role="status">Soltá los archivos para subirlos a {title}</div>}
    {shownCrumbs && <nav className="breadcrumbs" aria-label="Ruta"><Link className="back-link" to={parentUrl}>← Volver</Link>{shownCrumbs.map(item => item ? <span key={item.url}><span aria-hidden="true"> / </span><Link to={item.url} title={item.name} aria-current={item.url === crumbs?.at(-1)?.url ? 'page' : undefined}>{item.name}</Link></span> : <span className="crumb-ellipsis" key="ellipsis" aria-hidden="true">/ …</span>)}</nav>}
    <div className="page-heading browser-heading"><div>{!managed && <p className="eyebrow">Ubicación vinculada · solo lectura</p>}<h1>{title}</h1></div></div>
    {error && <p className="empty warning" role="alert"><strong>No se pudo abrir la carpeta</strong>{error}</p>}
    {loading && <p role="status">Cargando carpeta…</p>}
    {source?.offline && <section className="empty warning" role="status"><strong>Esta ubicación no está disponible</strong><p>Revisá que la carpeta exista y esté montada en Docker. Las otras ubicaciones siguen funcionando.</p></section>}
    {(drive || source) && !loading && !source?.offline && <>
      {uploadStatus && <p className="upload-result" role="status">{uploadStatus}</p>}
      <div className="browser-toolbar">
        <label className="search-label"><span className="sr-only">Buscar en esta carpeta</span><input type="search" placeholder="Buscar en esta carpeta" value={filter} onChange={event => setFilter(event.target.value)} /></label>
        {managed && <div className="browser-actions"><button className="button subtle" onClick={() => folderDialog.current?.showModal()}>+ Nueva carpeta</button><button className="button primary" onClick={() => uploadDialog.current?.showModal()}>↑ Subir archivos</button></div>}
      </div>
      <div className="browser-options">
        <span className="entry-count">{filter ? `${visible.length} de ${entries.length}` : entries.length} elemento{entries.length === 1 ? '' : 's'}</span>
        <label className="sort-label">Ordenar por <select value={sort} onChange={event => updateQuery('sort', event.target.value)}><option value="name">Nombre</option><option value="date">Más reciente</option></select></label>
        <div className="view-switch" role="group" aria-label="Tipo de vista"><button type="button" className={`button subtle ${view === 'list' ? 'current' : ''}`} aria-pressed={view === 'list'} onClick={() => updateQuery('view', 'list')}>Lista</button><button type="button" className={`button subtle ${view === 'grid' ? 'current' : ''}`} aria-pressed={view === 'grid'} onClick={() => updateQuery('view', 'grid')}>Cuadrícula</button></div>
      </div>
      {view === 'list' && <div className="column-labels"><span>Nombre</span><span>Tamaño</span><span>Fecha</span></div>}
      <EntryList entries={visible} view={view} onAction={managed ? (entry, action) => void handleAction(entry, action) : undefined} />
      {!entries.length && <p className="empty">{managed ? 'Esta carpeta está vacía. Subí un archivo o creá una carpeta.' : 'Esta carpeta está vacía.'}</p>}
      {filter && entries.length > 0 && !visible.length && <p className="empty">No hay elementos con ese nombre en esta carpeta.</p>}
    </>}
    {managed && <>
      <dialog ref={folderDialog} id="folder-dialog" onCancel={event => { if (creating) event.preventDefault() }} onClick={event => dismissOnBackdrop(event, creating)}><form onSubmit={createFolder}><h2>Nueva carpeta</h2><p>Se creará dentro de {title}.</p><label>Nombre<input value={folderName} onChange={event => setFolderName(event.target.value)} required maxLength={255} /></label>{dialogError && <p className="notice error" role="alert">{dialogError}</p>}<div className="dialog-actions"><button className="button subtle" type="button" disabled={creating} onClick={() => folderDialog.current?.close()}>Cancelar</button><button className="button primary" type="submit" disabled={creating}>Crear carpeta</button></div></form></dialog>
      <dialog ref={uploadDialog} id="upload-dialog" onClose={() => { setSelectedFiles([]); setUploadError(''); if (uploadInput.current) uploadInput.current.value = '' }} onCancel={event => { if (uploading) event.preventDefault() }} onClick={event => dismissOnBackdrop(event, uploading)}>
        <h2>Subir archivos</h2><p>Destino: {title}</p>
        <form onSubmit={event => { event.preventDefault(); void sendUploads(selectedFiles, true) }}>
          <div className={`upload-picker ${pickerDragging ? 'dragging' : ''}`} onDragOver={event => { event.preventDefault(); setPickerDragging(true) }} onDragLeave={() => setPickerDragging(false)} onDrop={event => { event.preventDefault(); event.stopPropagation(); setPickerDragging(false); setSelectedFiles(Array.from(event.dataTransfer.files)) }}>
            <strong>Soltá los archivos aquí</strong><span>o elegilos desde tu dispositivo</span>
            <button className="button subtle" type="button" disabled={uploading} onClick={() => uploadInput.current?.click()}>Elegir archivos</button>
            <input ref={uploadInput} hidden type="file" name="upload" multiple aria-label="Archivos para subir" onChange={event => { setSelectedFiles(Array.from(event.target.files ?? [])); event.target.value = '' }} />
          </div>
          {selectedFiles.length > 0 && <p className="selected-files" role="status">{selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles.length} archivos seleccionados`}</p>}
          {uploadError && <p className="notice error" role="alert">{uploadError}</p>}
          {uploading && <><div className="upload-progress" role="progressbar" aria-label="Progreso de subida" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div><p className="upload-status" role="status">Subiendo… {progress}%</p></>}
          <div className="dialog-actions"><button className="button subtle" type="button" disabled={uploading} onClick={() => uploadDialog.current?.close()}>Cancelar</button><button className="button primary" type="submit" disabled={uploading || !selectedFiles.length}>Subir {selectedFiles.length > 1 ? `${selectedFiles.length} archivos` : 'archivo'}</button></div>
        </form>
      </dialog>
      {pending?.action === 'trash' && <ConfirmDialog title="Mover a papelera" message={`¿Mover «${pending.entry.name}» a la papelera?`} confirmLabel="Mover a papelera" onClose={() => setPending(null)} onConfirm={async () => { await api<void>(`/nodes/${encodeURIComponent(pending.entry.id ?? '')}/trash`, 'POST'); await refresh() }} />}
      {pending && pending.action !== 'trash' && pending.action !== 'favorite' && <EntryEditDialog key={`${pending.entry.id}:${pending.action}`} entry={pending.entry} action={pending.action} destinations={drive?.destinations ?? []} onClose={() => setPending(null)} onChanged={() => void refresh()} />}
    </>}
  </div>
}
