/** Every styled region. Each has a stable default class, and can be overridden or extended per instance. */
export const defaultClasses = {
  root: 'idt',
  toolbar: 'idt__toolbar',
  search: 'idt__search',
  filters: 'idt__filters',
  filter: 'idt__filter',
  filterGroup: 'idt__filter idt__filter--group',
  pageSize: 'idt__page-size',
  export: 'idt__export',
  expandCell: 'idt__expand-cell',
  rowMenu: 'idt__rowmenu',
  rowMenuButton: 'idt__rowmenu-btn',
  rowMenuPanel: 'idt__rowmenu-panel',
  menuItem: 'idt__menuitem',
  menuConfirm: 'idt__menuconfirm',
  buttonDanger: 'idt__button idt__button--danger',
  menuItemDanger: 'idt__menuitem idt__menuitem--danger',
  editButton: 'idt__edit',
  editInput: 'idt__edit-input',
  editError: 'idt__edit-error',
  editSaved: 'idt__edit-saved',
  switch: 'idt__switch',
  switchThumb: 'idt__switch-thumb',
  columnFilter: 'idt__colfilter',
  columnFilterButton: 'idt__colfilter-btn',
  columnFilterMenu: 'idt__colfilter-menu',
  columnPicker: 'idt__columns',
  columnPickerMenu: 'idt__columns-menu',
  button: 'idt__button',
  buttonPrimary: 'idt__button idt__button--primary',
  buttonGhost: 'idt__button idt__button--ghost',
  filterButton: 'idt__button idt__filters-button',
  filterBadge: 'idt__badge-count',
  sheetOverlay: 'idt__overlay',
  sheet: 'idt__sheet',
  sheetHeader: 'idt__sheet-header',
  sheetTitle: 'idt__sheet-title',
  sheetDescription: 'idt__sheet-description',
  sheetBody: 'idt__sheet-body',
  sheetFooter: 'idt__sheet-footer',
  field: 'idt__field',
  fieldLabel: 'idt__field-label',
  input: 'idt__input',
  icon: 'idt__icon',
  footer: 'idt__footer',
  footerControls: 'idt__footer-controls',
  clear: 'idt__clear',
  bulkBar: 'idt__bulk',
  handleCell: 'idt__handle-cell',
  handle: 'idt__handle',
  rowMoving: 'idt__row--moving',
  dropBefore: 'idt__row--drop-before',
  dropAfter: 'idt__row--drop-after',
  columnGrip: 'idt__col-grip',
  columnDropBefore: 'idt__th--drop-before',
  columnDropAfter: 'idt__th--drop-after',
  notice: 'idt__notice',
  pickerRow: 'idt__picker-row',
  pickerMove: 'idt__picker-move',
  scroll: 'idt__scroll',
  scrollBounded: 'idt__scroll--bounded',
  more: 'idt__more',
  sentinel: 'idt__sentinel',
  table: 'idt__table',
  headerCell: 'idt__th',
  sortButton: 'idt__sort',
  row: 'idt__row',
  rowSelected: 'idt__row--selected',
  cell: 'idt__cell',
  selectCell: 'idt__select',
  numberCell: 'idt__number',
  actionsCell: 'idt__actions',
  expandButton: 'idt__expand',
  expandedRow: 'idt__expanded',
  checkbox: 'idt__checkbox',
  empty: 'idt__empty',
  loading: 'idt__loading',
  pagination: 'idt__pagination',
  summary: 'idt__summary',
  pages: 'idt__pages',
  badge: 'idt__badge',
  link: 'idt__link',
  srOnly: 'idt__sr-only',
} as const

export type DataTableRegion = keyof typeof defaultClasses

export type DataTableClassNames = Partial<Record<DataTableRegion, string>>

export type ClassResolver = (
  region: DataTableRegion,
  ...extra: (string | false | null | undefined)[]
) => string

/**
 * Resolve the class string for a region: the default class (unless `unstyled`), then the consumer's
 * class for that region, then any extra classes (state modifiers such as `idt--loading`).
 * `srOnly` is functional, not decorative, so it is kept even when unstyled.
 */
export function createClassResolver(classNames: DataTableClassNames = {}, unstyled = false): ClassResolver {
  return (region, ...extra) => {
    const keepDefault = !unstyled || region === 'srOnly'
    return [keepDefault ? defaultClasses[region] : '', classNames[region], ...extra]
      .filter((part): part is string => typeof part === 'string' && part !== '')
      .join(' ')
  }
}
