import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    setupFiles: ['./spec/setup.js'],
    include: ['spec/**/*.spec.js'],
    coverage: {
      include: ['public/convert.js'],
      thresholds: { 100: true }
    }
  }
})
