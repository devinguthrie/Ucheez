// Prevent expo/src/winter/installGlobal from lazily requiring ImportMetaRegistry
// (which uses import.meta syntax incompatible with the jest runtime).
// By pre-defining __ExpoImportMetaRegistry as a plain object, the lazy getter
// installed by runtime.native.ts will never fire.
if (typeof globalThis.__ExpoImportMetaRegistry === 'undefined') {
  Object.defineProperty(globalThis, '__ExpoImportMetaRegistry', {
    value: { registry: new Map() },
    configurable: true,
    writable: true,
    enumerable: false,
  });
}

// structuredClone is available in Node 17+ but the jest test environment may
// not have it defined as a global. Polyfill it here so the expo winter runtime
// lazy getter doesn't try to load @ungap/structured-clone via require().
if (typeof globalThis.structuredClone === 'undefined') {
  globalThis.structuredClone = (obj) => JSON.parse(JSON.stringify(obj));
}
