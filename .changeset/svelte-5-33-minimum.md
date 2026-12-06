---
'praxis-kit': minor
---

The Svelte adapter now needs `svelte` 5.33.5 or later (it was `>=5`). It merges composed props with
`universal-slots`, which supports Svelte from 5.33.5. If you are on an earlier Svelte 5, upgrade
`svelte` before updating.
