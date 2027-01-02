// The old-workarounds fixture (tests/old-workarounds.spec.ts): one component that writes, as they
// are meant to be written, the four things a list of known defects said to write another way.
// `window.__workarounds` is set once the host is defined.
await import('./wk-host.pdx');
await customElements.whenDefined('app-wk-host');
window.__workarounds = { ready: true };
