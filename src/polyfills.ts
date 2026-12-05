/**
 * Lightweight runtime polyfills so FretGlow runs smoothly even on older Android 8/9 WebView
 * & MIUI Browser engines (Chromium 64–79).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
(function installCompatPolyfills() {
  const g: any = typeof window !== 'undefined' ? window : self;

  if (typeof (g as any).globalThis === 'undefined') {
    (g as any).globalThis = g;
  }

  if (typeof g.queueMicrotask !== 'function') {
    g.queueMicrotask = (cb: () => void) => {
      Promise.resolve().then(cb).catch((err) => {
        setTimeout(() => { throw err; }, 0);
      });
    };
  }

  if (!Array.prototype.flat) {
    Object.defineProperty(Array.prototype, 'flat', {
      configurable: true,
      writable: true,
      value: function flat(this: any[], depth = 1): any[] {
        const res: any[] = [];
        const flatten = (arr: any[], d: number) => {
          for (let i = 0; i < arr.length; i++) {
            if (Array.isArray(arr[i]) && d > 0) flatten(arr[i], d - 1);
            else res.push(arr[i]);
          }
        };
        flatten(this, depth);
        return res;
      },
    });
  }

  if (!Array.prototype.flatMap) {
    Object.defineProperty(Array.prototype, 'flatMap', {
      configurable: true,
      writable: true,
      value: function flatMap(this: any[], fn: any, thisArg?: any): any[] {
        return this.map(fn, thisArg).flat(1);
      },
    });
  }

  if (!Object.fromEntries) {
    (Object as any).fromEntries = function fromEntries(entries: Iterable<[string, any]>) {
      const obj: Record<string, any> = {};
      for (const [k, v] of entries) obj[k] = v;
      return obj;
    };
  }

  if (!String.prototype.replaceAll) {
    Object.defineProperty(String.prototype, 'replaceAll', {
      configurable: true,
      writable: true,
      value: function replaceAll(this: string, search: string | RegExp, replacement: string): string {
        if (search instanceof RegExp) return this.replace(search, replacement);
        return this.split(String(search)).join(replacement);
      },
    });
  }

  if (typeof g.structuredClone !== 'function') {
    g.structuredClone = (val: any) => JSON.parse(JSON.stringify(val));
  }

  if (typeof (Array.prototype as any).at !== 'function') {
    Object.defineProperty(Array.prototype, 'at', {
      configurable: true,
      writable: true,
      value: function at(this: any[], n: number) {
        const k = Math.trunc(n) || 0;
        const idx = k < 0 ? this.length + k : k;
        return idx >= 0 && idx < this.length ? this[idx] : undefined;
      },
    });
  }
})();
