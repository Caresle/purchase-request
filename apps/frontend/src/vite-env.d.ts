/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'mock' | 'http'
  /** Base URL of the API. By default /api, on the same origin. */
  readonly VITE_API_URL?: string
}
