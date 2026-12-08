export interface FloatingPosition {
  top: number
  left: number
}

export function computeFloatingPosition(
  triggerRect: DOMRect,
  panelWidth: number,
  panelHeight: number,
  options: {
    align?: 'left' | 'right'
    gap?: number
    margin?: number
  } = {},
): FloatingPosition {
  const gap = options.gap ?? 6
  const margin = options.margin ?? 12
  const vw = window.innerWidth
  const vh = window.innerHeight

  const spaceBelow = vh - triggerRect.bottom - margin
  const spaceAbove = triggerRect.top - margin
  const openUpward = spaceBelow < panelHeight + gap && spaceAbove > spaceBelow

  const rawTop = openUpward
    ? triggerRect.top - panelHeight - gap
    : triggerRect.bottom + gap
  const top = Math.max(margin, Math.min(vh - panelHeight - margin, rawTop))

  const rawLeft =
    options.align === 'right'
      ? triggerRect.right - panelWidth
      : triggerRect.left
  const left = Math.max(margin, Math.min(vw - panelWidth - margin, rawLeft))

  return { top, left }
}
