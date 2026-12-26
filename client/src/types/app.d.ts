/** From the root package.json, filled in by vite.config.ts. */
declare const __APP_VERSION__: string;
declare const __APP_AUTHOR__: string;
/** The text of the root CHANGELOG.md. */
declare const __CHANGELOG__: string;

/** In Chromium since 133, but not yet in TypeScript's DOM types. */
interface HTMLElement {
  showPopover(options: { source: HTMLElement }): void;
}
