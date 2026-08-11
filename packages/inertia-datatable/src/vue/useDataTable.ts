import { onBeforeUnmount, shallowRef, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import { router } from '@inertiajs/vue3'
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
 * Headless table state for Vue: no markup, just reactive state and actions. Call it in `setup()`.
 * `table` and `options` may be refs or getters, for example `() => props.table`.
 *
 * ```ts
 * const { state, actions } = useDataTable(() => props.users, { rowKey: 'id' })
 * // state.value.rows, actions.setSearch('ann')
 * ```
 */
export function useDataTable<Row extends object = Record<string, unknown>>(
  table: MaybeRefOrGetter<DataTablePayload<Row>>,
  options: MaybeRefOrGetter<UseDataTableOptions<Row>> = {},
): { state: ShallowRef<DataTableSnapshot<Row>>; actions: DataTableController<Row> } {
  const resolveOptions = (): ControllerOptions<Row> => {
    const current = toValue(options)
    return { ...current, navigate: current.navigate ?? inertiaNavigate }
  }

  const controller = new DataTableController(toValue(table), resolveOptions())
  const state = shallowRef(controller.getSnapshot())

  const unsubscribe = controller.subscribe(() => {
    state.value = controller.getSnapshot()
  })

  watch(
    () => toValue(table),
    (next) => controller.setTable(next, true),
  )
  watch(resolveOptions, (next) => controller.setOptions(next, true))

  onBeforeUnmount(() => {
    unsubscribe()
    controller.dispose()
  })

  return { state, actions: controller }
}
