import { describe, expect, it } from 'vitest'
import type { Entry } from '../api/types'
import { defaultOrder, sortEntries } from './browserSort'

function entry(name: string, kind: Entry['kind'], updated_at: string): Entry {
  return { id: name, parent_id: null, source_id: null, path: null, name, kind, updated_at, size_bytes: 0, favorite: false, tags: [], location: 'Mi Drive' }
}

const entries = [
  entry('B.txt', 'file', '2026-01-01T00:00:00Z'),
  entry('A.txt', 'file', '2026-03-01T00:00:00Z'),
  entry('Carpeta', 'folder', '2026-02-01T00:00:00Z'),
]

describe('orden local del explorador', () => {
  it('ordena nombres en ambos sentidos, con carpetas primero y sin mutar los datos', () => {
    expect(sortEntries(entries, defaultOrder('name')).map(item => item.name)).toEqual(['Carpeta', 'A.txt', 'B.txt'])
    expect(sortEntries(entries, { field: 'name', direction: 'desc' }).map(item => item.name)).toEqual(['Carpeta', 'B.txt', 'A.txt'])
    expect(entries[0].name).toBe('B.txt')
  })

  it('muestra primero lo más nuevo y permite invertir la fecha', () => {
    expect(sortEntries(entries, defaultOrder('date')).map(item => item.name)).toEqual(['A.txt', 'Carpeta', 'B.txt'])
    expect(sortEntries(entries, { field: 'date', direction: 'asc' }).map(item => item.name)).toEqual(['B.txt', 'Carpeta', 'A.txt'])
  })
})
