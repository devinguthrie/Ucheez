// Minimal stub for expo/src/winter/runtime.native — prevents the jest runtime
// from executing import.meta in ImportMetaRegistry.ts during test setup.
// The winter runtime polyfills (TextDecoder, URL, __ExpoImportMetaRegistry etc.)
// are not needed in a jest (Node.js) environment.
module.exports = {};
