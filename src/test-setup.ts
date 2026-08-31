import '@testing-library/jest-dom'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(cleanup)

// jsdom does not implement window.matchMedia — polyfill so RTL/components don't crash.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: () => ({ matches: false, addListener() {}, removeListener() {} }),
})

// jsdom does not implement ResizeObserver — recharts uses it for ResponsiveContainer.
;(globalThis as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver =
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

// Pin timezone to UTC for deterministic date arithmetic in calendar.test.ts.
process.env.TZ = 'UTC'
