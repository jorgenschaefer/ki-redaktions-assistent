import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) }
const ignored = ['**/node_modules/**', '**/dist/**', '.next/**', 'src/generated/**']

export default defineConfig({
  test: {
    projects: [
      {
        // Mechanik: Vorschlagskommandos, Schema und Skripte laufen ohne DOM.
        resolve: { alias },
        test: {
          name: 'mechanics',
          environment: 'node',
          include: ['**/*.{test,spec}.?(c|m)[jt]s'],
          exclude: ignored,
        },
      },
      {
        // Oberfläche: React-Komponenten gegen ein jsdom-Dokument.
        plugins: [react()],
        resolve: { alias },
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['**/*.{test,spec}.?(c|m)[jt]sx'],
          exclude: ignored,
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
})
