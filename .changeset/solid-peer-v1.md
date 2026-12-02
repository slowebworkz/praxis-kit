---
'praxis-kit': patch
---

`praxis-kit/solid` now declares `solid-js >=1.6 <2` as its peer range (it was `>=1.6`). Solid 2.0
moved `solid-js/web` to the separate `@solidjs/web` package, so `praxis-kit/solid` fails to import
against Solid 2. Package managers now flag that pairing up front instead of it failing at runtime.
Solid 2 support is not implemented yet.
