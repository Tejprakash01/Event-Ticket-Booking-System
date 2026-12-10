/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the API when it is hosted separately; empty for same-origin. */
  readonly VITE_API_URL?: string;
}
