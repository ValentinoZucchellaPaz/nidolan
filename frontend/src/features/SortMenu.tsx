/** Orden del mosaico: cambia el estado local y usa el mismo menú emergente que las acciones de archivos. */
import { useId, useRef, useState } from 'react'
import { defaultOrder, type SortField, type SortOrder } from './browserSort'

export function SortMenu({ order, onChange }: { order: SortOrder; onChange: (order: SortOrder) => void }) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const label = order.field === 'name' ? 'Nombre' : 'Fecha'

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
      menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`
    }
  }

  function choose(next: SortOrder) {
    popover.current?.hidePopover()
    onChange(next)
  }

  return <>
    <button ref={button} type="button" className="sort-heading grid-sort-trigger" aria-label={`Orden: ${label}, ${order.direction === 'asc' ? 'ascendente' : 'descendente'}. Cambiar orden`} aria-expanded={open} aria-controls={id} onClick={toggle}>
      {label} <span aria-hidden="true">{order.direction === 'asc' ? '↑' : '↓'}</span>
    </button>
    <div ref={popover} id={id} popover="auto" className="entry-menu sort-menu" onToggle={event => setOpen(event.currentTarget.matches(':popover-open'))}>
      {(['name', 'date'] as SortField[]).map(field =>
        <button key={field} type="button" aria-pressed={order.field === field} onClick={() => choose(defaultOrder(field))}>
          {field === 'name' ? 'Nombre' : 'Fecha'}
        </button>
      )}
      <hr />
      <button type="button" aria-pressed={order.direction === 'asc'} onClick={() => choose({ ...order, direction: 'asc' })}>Ascendente</button>
      <button type="button" aria-pressed={order.direction === 'desc'} onClick={() => choose({ ...order, direction: 'desc' })}>Descendente</button>
    </div>
  </>
}
