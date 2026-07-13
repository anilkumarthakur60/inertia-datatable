/**
 * Pointer and keyboard plumbing for reordering rows and columns. The table never moves the dragged
 * element while the pointer is down (the drop position is shown with an indicator instead), so pointer
 * capture stays valid in every framework.
 */

export type PointerDragHandlers = {
  /** Which item is under the pointer, as an index; null when none. */
  indexAt: (x: number, y: number) => number | null
  onMove: (index: number) => void
  /** `commit` is false when the drag was cancelled (Escape, lost pointer). */
  onEnd: (commit: boolean) => void
}

/** The index stored in `attribute` on the closest ancestor of whatever is at the point. */
export function indexAtPoint(x: number, y: number, attribute: string): number | null {
  if (typeof document === 'undefined') return null
  const element = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[${attribute}]`)
  const value = element?.getAttribute(attribute)
  if (value === null || value === undefined) return null
  const index = Number(value)
  return Number.isInteger(index) ? index : null
}

/** Start tracking a drag that began with `event` on `handle`. Ends on release, cancel or Escape. */
export function beginPointerDrag(
  handle: HTMLElement,
  event: PointerEvent,
  handlers: PointerDragHandlers,
): void {
  let finished = false

  try {
    handle.setPointerCapture(event.pointerId)
  } catch {
    /* capture is an optimization; listeners below still work */
  }

  const finish = (commit: boolean): void => {
    if (finished) return
    finished = true
    handle.removeEventListener('pointermove', onMove)
    handle.removeEventListener('pointerup', onUp)
    handle.removeEventListener('pointercancel', onCancel)
    document.removeEventListener('keydown', onKey, true)
    try {
      handle.releasePointerCapture(event.pointerId)
    } catch {
      /* already released */
    }
    handlers.onEnd(commit)
  }

  function onMove(moveEvent: PointerEvent): void {
    const index = handlers.indexAt(moveEvent.clientX, moveEvent.clientY)
    if (index !== null) handlers.onMove(index)
  }
  function onUp(): void {
    finish(true)
  }
  function onCancel(): void {
    finish(false)
  }
  function onKey(keyEvent: KeyboardEvent): void {
    if (keyEvent.key !== 'Escape') return
    keyEvent.stopPropagation()
    finish(false)
  }

  handle.addEventListener('pointermove', onMove)
  handle.addEventListener('pointerup', onUp)
  handle.addEventListener('pointercancel', onCancel)
  document.addEventListener('keydown', onKey, true)
}

export type MoveKeyHandlers = {
  moving: boolean
  /** Layout direction of the axis the item moves along. */
  axis: 'x' | 'y'
  rtl: boolean
  start: () => void
  by: (delta: number) => void
  toEdge: (end: boolean) => void
  commit: () => void
  cancel: () => void
}

type KeyLike = { key: string; preventDefault: () => void; stopPropagation: () => void }

/**
 * Keyboard reordering: Space or Enter picks up and drops, arrows move, Home and End jump, Escape cancels.
 * Returns true when the key was handled.
 */
export function handleMoveKey(event: KeyLike, h: MoveKeyHandlers): boolean {
  const key = event.key
  const take = (): true => {
    event.preventDefault()
    event.stopPropagation()
    return true
  }

  if (!h.moving) {
    if (key === ' ' || key === 'Enter') {
      h.start()
      return take()
    }
    return false
  }

  if (key === ' ' || key === 'Enter') {
    h.commit()
    return take()
  }
  if (key === 'Escape') {
    h.cancel()
    return take()
  }
  if (key === 'Home') {
    h.toEdge(false)
    return take()
  }
  if (key === 'End') {
    h.toEdge(true)
    return take()
  }

  const forward = h.axis === 'y' ? 'ArrowDown' : h.rtl ? 'ArrowLeft' : 'ArrowRight'
  const backward = h.axis === 'y' ? 'ArrowUp' : h.rtl ? 'ArrowRight' : 'ArrowLeft'
  if (key === forward) {
    h.by(1)
    return take()
  }
  if (key === backward) {
    h.by(-1)
    return take()
  }

  return false
}

export function isRtl(element: Element | null): boolean {
  return (
    element !== null &&
    typeof getComputedStyle === 'function' &&
    getComputedStyle(element).direction === 'rtl'
  )
}
