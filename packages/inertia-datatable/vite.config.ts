import { defineConfig } from 'vite'
import vueJsx from '@vitejs/plugin-vue-jsx'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    vueJsx({ include: /src\/vue\/.*\.tsx$/ }),
    react(),
    {
      name: 'react-tsx-esbuild',
      enforce: 'post',
      config: () => ({
        // Keep Vue TSX for its JSX plugin, but let esbuild compile the React entry.
        esbuild: { include: /(\.ts$|src\/react\/.*\.tsx$)/ },
      }),
    },
  ],
  build: {
    lib: {
      entry: {
        core: 'src/core/index.ts',
        vue: 'src/vue/index.ts',
        react: 'src/react/index.ts',
      },
      formats: ['es'],
    },
    rollupOptions: {
      external: ['@inertiajs/react', '@inertiajs/vue3', 'react', 'react-dom', 'react/jsx-runtime', 'vue'],
    },
  },
})
