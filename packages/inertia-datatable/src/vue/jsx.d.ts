import type { VNodeChild } from 'vue'

declare module '@vue/runtime-dom' {
  interface HTMLAttributes {
    children?: VNodeChild
  }

  interface SVGAttributes {
    children?: VNodeChild
  }
}
