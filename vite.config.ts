import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), mode === 'offline' && viteSingleFile()],
  build:
    mode === 'offline'
      ? { outDir: 'offline' }
      : {
          chunkSizeWarningLimit: 640,
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  { name: 'pnp', test: /handeye\/observations\.json$/ },
                  { name: 'three', test: /node_modules\/three\// },
                  { name: 'katex', test: /node_modules\/katex\// },
                  { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
                ],
              },
            },
          },
        },
}))
