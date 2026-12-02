/** Íconos de tipos de archivo usados en lista y cuadrícula. */
export function Icon({ kind }: { kind: string }) {
  return <svg className={`file-icon ${kind}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'folder' ? <path d="M2.5 7a2 2 0 0 1 2-2H10l2 2h7.5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" />
      : kind === 'image' ? <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8" r="1.5" /><path d="m4 18 5-5 3 3 3-4 5 6" /></>
      : kind === 'video' ? <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m10 8 6 4-6 4z" /></>
      : <><path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" /><path d="M14 2v5h5" />{kind === 'pdf' && <path d="M8 16h8" />}</>}
  </svg>
}

export function iconKind(name: string, folder: boolean): string {
  if (folder) return 'folder'
  if (/\.pdf$/i.test(name)) return 'pdf'
  if (/\.(gif|jpe?g|png|webp|heic)$/i.test(name)) return 'image'
  if (/\.(mp4|mkv|mov|avi|webm)$/i.test(name)) return 'video'
  return 'file'
}
