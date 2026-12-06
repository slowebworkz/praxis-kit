---
'praxis-kit': patch
---

Solid: a component that composes another with `compose.with` now updates its rendered element when
its props change. Before, every prop except `class` kept its first value, so a changed `aria-label`
or `data-*` attribute never reached the element and a replaced `onClick` stopped click handling.

Two smaller changes come with it. Classes from both components are de-duplicated, and a class
toggled off with `{ name: false }` removes the same class from the other side. A `style` string is
now merged with the other side's styles instead of replacing them.
