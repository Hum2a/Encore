/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Dev API origin; production builds leave unset/empty for same-origin `/v1`. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*?worker' {
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}
