import { useEffect, useReducer, useRef } from 'react'
import { router } from '@inertiajs/react'
import {
  DataTableController,
  type ControllerOptions,
  type DataTablePayload,
  type DataTableSnapshot,
  type Navigator,
} from '../core/index.js'

export type UseDataTableOptions<Row extends object = Record<string, unknown>> = Omit<
  ControllerOptions<Row>,
  'navigate'
> & {
  /** Replaces the Inertia router. */
  navigate?: Navigator
}

const inertiaNavigate: Navigator = (url, options) => {
  router.get(
    url,
    {},
    {
      preserveState: options.preserveState,
      preserveScroll: options.preserveScroll,
      replace: options.replace,
      ...(options.only ? { only: options.only } : {}),
      ...(options.preserveUrl ? { preserveUrl: true } : {}),
      onStart: options.onStart,
      onFinish: options.onFinish,
    },
  )
}

/**
 * Headless table state for React: no markup, just state and actions. Build your own table, or use
 * the built-in `DataTable`, which is made from this hook.
 *
 * ```tsx
 * const { state, actions } = useDataTable(users, { rowKey: 'id' })
 * ```
 */
export function useDataTable<Row extends object = Record<string, unknown>>(
  table: DataTablePayload<Row>,
  options: UseDataTableOptions<Row> = {},
): { state: DataTableSnapshot<Row>; actions: DataTableController<Row> } {
  const [, rerender] = useReducer((count: number) => count + 1, 0)
  const resolved: ControllerOptions<Row> = { ...options, navigate: options.navigate ?? inertiaNavigate }

  const ref = useRef<DataTableController<Row> | null>(null)
  if (ref.current === null) ref.current = new DataTableController(table, resolved)
  const controller = ref.current

  // Silent during render; the snapshot read below already reflects the new props.
  controller.setOptions(resolved)
  controller.setTable(table)

  useEffect(() => {
    const unsubscribe = controller.subscribe(rerender)
    return () => {
      unsubscribe()
      controller.dispose()
    }
  }, [controller])

  return { state: controller.getSnapshot(), actions: controller }
}
