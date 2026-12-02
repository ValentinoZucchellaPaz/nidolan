/** Dibuja archivos de ambos espacios con sus enlaces autenticados. */
import { Link } from 'react-router-dom'
import { canPreview, entryUrl, fileUrl } from '../api/client'
import type { Entry } from '../api/types'
import { EntryMenu, type EntryAction } from '../features/EntryMenu'
import { Icon, iconKind } from './Icon'

export function formatSize(size: number): string {
  if (size < 1024) return `${size} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = size / 1024
  let index = 0
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index++ }
  return `${value.toFixed(1)} ${units[index]}`
}

export function EntryList({ entries, view = 'list', onAction }: { entries: Entry[]; view?: 'list' | 'grid'; onAction?: (entry: Entry, action: EntryAction) => void }) {
  if (view === 'grid') return <div className="file-grid" id="file-list">{entries.map(entry => {
    const kind = iconKind(entry.name, entry.kind === 'folder')
    const url = entryUrl(entry)
    return <article className="grid-card" key={entry.id ?? `${entry.source_id}:${entry.path}`}>
      <Link className="grid-card-link" to={url}>{gridContent(entry, kind)}</Link>
      {onAction && <EntryMenu entry={entry} onAction={onAction} grid />}
    </article>
  })}</div>
  return <div className="file-list" id="file-list">{entries.map(entry => {
    const kind = iconKind(entry.name, entry.kind === 'folder')
    const url = entryUrl(entry)
    return <article className="file-row" key={entry.id ?? `${entry.source_id}:${entry.path}`}>
      <Link className="row-link" to={url} aria-label={`${entry.kind === 'folder' ? 'Abrir carpeta' : 'Abrir archivo'} ${entry.name}`}>{rowContent(entry, kind)}</Link>
      {onAction && <EntryMenu entry={entry} onAction={onAction} />}
    </article>
  })}</div>
}

function rowContent(entry: Entry, kind: string) {
  return <>
    <span className="entry-icon"><Icon kind={kind} /></span>
    <span className="entry-main"><span className="entry-name" title={entry.name}>{entry.name}{entry.favorite && <span className="favorite-mark" aria-label="Favorito"> ★</span>}</span>{entry.tags.length > 0 && <span className="tag-list">{entry.tags.map(tag => <span className="tag-chip" key={tag}>{tag}</span>)}</span>}<span className="entry-mobile-meta">{entry.kind === 'folder' ? 'Carpeta' : formatSize(entry.size_bytes)} · {new Date(entry.updated_at).toLocaleDateString('es-AR')}</span></span>
    <span className="entry-size">{entry.kind === 'folder' ? '—' : formatSize(entry.size_bytes)}</span>
    <time className="entry-date">{new Date(entry.updated_at).toLocaleDateString('es-AR')}</time>
    <span className="row-chevron" aria-hidden="true">›</span>
  </>
}

function gridContent(entry: Entry, kind: string) {
  return <>
    {kind === 'image' && canPreview(entry) ? <img className="grid-thumb" src={fileUrl(entry, 'content')} alt="" loading="lazy" /> : <span className="grid-icon"><Icon kind={kind} /></span>}
    <span className="grid-name" title={entry.name}>{entry.name}{entry.favorite && <span className="favorite-mark" aria-label="Favorito"> ★</span>}</span>
    {entry.tags.length > 0 && <span className="tag-list">{entry.tags.map(tag => <span className="tag-chip" key={tag}>{tag}</span>)}</span>}
    <span className="grid-meta">{entry.kind === 'folder' ? 'Carpeta' : formatSize(entry.size_bytes)} · {new Date(entry.updated_at).toLocaleDateString('es-AR')}</span>
  </>
}
