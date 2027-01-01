// The if-slot fixture (tests/if-slot.spec.ts): a host whose template puts a conditional around a
// component that projects its children, and a conditional inside the children a component projects.
// `window.__ifSlot` is set once the host is defined.
await import('./if-host.pdx');
await customElements.whenDefined('app-if-host');
await customElements.whenDefined('app-if-card');
window.__ifSlot = { ready: true };
