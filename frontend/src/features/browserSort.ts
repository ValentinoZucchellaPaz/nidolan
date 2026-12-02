/** Ordena una carpeta en memoria sin modificar la respuesta de la API. */
import type { Entry } from '../api/types'

export type SortField = 'name' | 'date'
export type SortOrder = { field: SortField; direction: 'asc' | 'desc' }

export function defaultOrder(field: SortField): SortOrder {
  return { field, direction: field === 'name' ? 'asc' : 'desc' }
}

const names = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })

export function sortEntries(entries: Entry[], order: SortOrder): Entry[] {
  const sign = order.direction === 'asc' ? 1 : -1
  return [...entries].sort((a, b) => {
    if (order.field === 'name') {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1
      return sign * names.compare(a.name, b.name)
    }
    return sign * (Date.parse(a.updated_at) - Date.parse(b.updated_at)) || names.compare(a.name, b.name)
  })
}
