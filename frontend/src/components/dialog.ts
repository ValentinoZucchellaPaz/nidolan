import type { MouseEvent } from 'react'

/** Cierra un diálogo al pulsar fuera de su caja, salvo durante una operación. */
export function dismissOnBackdrop(event: MouseEvent<HTMLDialogElement>, busy = false) {
  const dialog = event.currentTarget
  if (busy || event.target !== dialog) return
  const box = dialog.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
}
