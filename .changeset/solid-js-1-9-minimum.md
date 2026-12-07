---
'praxis-kit': minor
---

The Solid adapter now needs `solid-js` 1.9 or later, still below 2 (it was `>=1.6`). It merges
composed props with `universal-slots`, which supports Solid from 1.9. If you are on an older Solid
1.x, upgrade `solid-js` before updating.
