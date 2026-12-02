/** Acciones breves de Mi Drive; Popover cierra con Escape o clic exterior. */
import { useId, useRef, useState, type RefObject } from 'react'
import type { Entry } from '../api/types'
import { fileUrl } from '../api/client'

export type EntryAction = 'favorite' | 'rename' | 'tags' | 'move' | 'trash'

export function EntryMenu({ entry, onAction, grid = false, buttonRef }: { entry: Entry; onAction: (entry: Entry, action: EntryAction) => void; grid?: boolean; buttonRef?: RefObject<HTMLButtonElement | null> }) {
  const id = useId()
  const ownButton = useRef<HTMLButtonElement>(null)
  const button = buttonRef ?? ownButton
  const popover = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  function toggle() {
    const menu = popover.current
    if (!menu) return
    if (menu.matches(':popover-open')) { menu.hidePopover(); return }
    menu.showPopover()
    const rect = button.current?.getBoundingClientRect()
    if (rect) {
      const width = menu.getBoundingClientRect().width
      const below = window.innerHeight - rect.bottom >= menu.offsetHeight + 8
      menu.style.top = `${below ? rect.bottom + 6 : Math.max(8, rect.top - menu.offsetHeight - 6)}px`
      menu.style.left = `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`
    }
  }
  function act(action: EntryAction) { popover.current?.hidePopover(); onAction(entry, action) }
  return <>
    <button ref={button} type="button" className={`row-menu ${grid ? 'grid-menu' : ''}`} aria-label={`Acciones de ${entry.name}`} aria-expanded={open} aria-controls={id} onClick={toggle}>
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <circle cx="8" cy="3" r="1.35" />
        <circle cx="8" cy="8" r="1.35" />
        <circle cx="8" cy="13" r="1.35" />
      </svg>
    </button>
    <div ref={popover} id={id} popover="auto" className="entry-menu" onToggle={event => setOpen(event.currentTarget.matches(':popover-open'))}>
      <button onClick={() => act('favorite')}>{entry.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}</button>
      <button onClick={() => act('rename')}>Renombrar</button>
      <button onClick={() => act('tags')}>Editar etiquetas</button>
      <button onClick={() => act('move')}>Mover</button>
      {entry.kind === 'file' && <a href={fileUrl(entry, 'download')} onClick={() => popover.current?.hidePopover()}>Descargar</a>}
      <button className="menu-danger" onClick={() => act('trash')}>Mover a papelera</button>
    </div>
  </>
}
