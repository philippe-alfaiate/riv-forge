// The Rive web runtime is loaded as a classic script (./runtime/rive.js) that defines
// a global `rive`; types come from the @rive-app/canvas package (dev dependency).
import type * as RiveRuntime from "@rive-app/canvas";

declare global {
  const rive: typeof RiveRuntime;
}

export {};
