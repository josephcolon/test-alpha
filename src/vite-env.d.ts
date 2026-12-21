/// <reference types="vite/client" />

declare module 'virtual:vo-manifest' {
  /** Ids of the narrator clips present in public/audio/vo (without the .mp3 extension). */
  const ids: string[];
  export default ids;
}
