---
'praxis-kit': patch
---

Svelte: a component that composes another with `compose.with` now keeps the other component's
handlers and styles. Before, its `onclick` was dropped whenever the composing component had one too,
its camelCase handlers (`onClick`) never fired, and its `style` object was lost. Now both handlers
run, the composing component's first, and the other's is skipped once the first calls
`preventDefault`. Styles from both are merged, the composing component's winning per property.

Classes are also de-duplicated when the composed component has no Praxis styling of its own.
