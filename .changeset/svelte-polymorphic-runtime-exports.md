---
'praxis-kit': patch
---

Svelte: `praxis-kit/svelte/Polymorphic.svelte` loads again. Since 1.1.2 it imported helpers that the
package didn't export alongside it, so a Svelte app failed to build or load it with an error such as
"does not provide an export named 'mergeSlotProps'" (1.4.0: `'filterAllPropsForPartner'`).
