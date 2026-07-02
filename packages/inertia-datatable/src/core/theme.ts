/** Palette overrides accepted by the `colors` prop. Each maps to the `--idt-*` variable of the same meaning. */
export type DataTableColors = Partial<
  Record<
    | 'text'
    | 'muted'
    | 'surface'
    | 'border'
    | 'borderStrong'
    | 'headerBg'
    | 'hover'
    | 'rowSelected'
    | 'primary'
    | 'primaryText'
    | 'accent'
    | 'ring'
    | 'danger'
    | 'dangerBg',
    string
  >
>

const VARIABLES: Record<keyof DataTableColors, string> = {
  text: '--idt-text',
  muted: '--idt-muted',
  surface: '--idt-surface',
  border: '--idt-border',
  borderStrong: '--idt-border-strong',
  headerBg: '--idt-header-bg',
  hover: '--idt-hover',
  rowSelected: '--idt-row-selected',
  primary: '--idt-primary',
  primaryText: '--idt-primary-text',
  accent: '--idt-accent',
  ring: '--idt-ring',
  danger: '--idt-danger',
  dangerBg: '--idt-danger-bg',
}

/** A single color value: no separators, braces, comments or functions that load resources. */
function isSafeColor(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 100 &&
    !/[;{}\\]|\/\*|url\(|expression\(|@import/i.test(value)
  )
}

/** The inline CSS variables for `colors` (unknown keys and unsafe values are dropped). Undefined when empty. */
export function colorVariables(colors: DataTableColors | undefined): Record<string, string> | undefined {
  if (!colors) return undefined
  const style: Record<string, string> = {}
  for (const [key, variable] of Object.entries(VARIABLES)) {
    const value = colors[key as keyof DataTableColors]
    if (value !== undefined && isSafeColor(value)) style[variable] = value.trim()
  }
  return Object.keys(style).length > 0 ? style : undefined
}

/** The `data-idt-theme` attribute value for a `theme` prop; undefined for `auto`. */
export function themeAttribute(theme: 'auto' | 'light' | 'dark' | 'system' | undefined): string | undefined {
  return theme === 'light' || theme === 'dark' || theme === 'system' ? theme : undefined
}
