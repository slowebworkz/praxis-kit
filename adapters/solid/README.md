# praxis-kit/solid

SolidJS adapter for praxis-kit — polymorphic components with ARIA contracts, variant composition,
and structural child validation.

---

## Installation

```bash
pnpm add praxis-kit
```

SolidJS is a peer dependency:

```bash
pnpm add solid-js
```

---

## Usage

```ts
import { createContractComponent } from 'praxis-kit/solid'
import { defineContract } from 'praxis-kit/contract'

export const buttonContract = defineContract({
  tag: 'button',
  name: 'Button',
  defaults: { type: 'button' },
  styling: {
    base: 'btn',
    variants: { size: { sm: 'btn--sm', lg: 'btn--lg' } },
    defaults: { size: 'md' },
  },
  enforcement: {
    strict: 'warn',
    aria: [{ rule: 'no-redundant-role' }],
  },
})

const Button = createContractComponent(buttonContract)
```

`defineContract` pins the config object to its own concrete type before it reaches
`createContractComponent` — the same object works unchanged if you pass it to another adapter's
`createContractComponent` instead, and it's what lets `ContractProps<typeof Button>` (below) recover
the exact prop shape later. Skipping it and passing a plain object literal straight to
`createContractComponent` still works — `defineContract` is a naming/reuse convenience, not a
requirement.

The returned component is a standard Solid component. Pass `as` to change the rendered element:

```tsx
<Button as="a" href="/home">
  Home
</Button>
```

Pass `asChild` with a render-prop function as `children` — unlike React/Vue's clone-onto-a-single-
child-element model, Solid's `asChild` hands the fully resolved DOM props (class, ARIA role, ref, …)
to a function you call yourself, so _you_ decide what element renders them:

```tsx
<Button asChild>{(props) => <a href="/home" {...props} />}</Button>
```

`children` that isn't a function throws (`SlotValidator.assertRenderFn`).

Spreading `props` last lets them overwrite your own `class` and handlers. To merge the two instead,
use `composeProps`:

```tsx
import { composeProps } from 'praxis-kit/solid'

const HomeLink = () => (
  <Button asChild>
    {(props) => <a {...composeProps(props, { href: '/home', class: 'link', onClick: track })} />}
  </Button>
)
```

Your props win, except that classes are joined, styles are merged, both handlers run (yours first)
and both refs are called. Every prop stays reactive. Pass
`{ eventPolicy: 'skip-source-on-default-prevented' }` as the third argument to skip the component's
handler when yours calls `preventDefault`. Call `composeProps` once per render function, as above;
props that first appear after it runs are not picked up.

---

## Exports

| Export                                                                                                | Description                                                  |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `createContractComponent`                                                                             | Factory: styling + ARIA enforcement + children validation    |
| `SolidFactoryOptions` (type)                                                                          | Factory options with Solid-specific extensions               |
| `composeProps`, `SolidCompositionOptions` (type)                                                      | Merge `asChild` props with your own (from `universal-slots`) |
| `ContractProps<T>` (type)                                                                             | A built component's prop contract, recovered from `typeof X` |
| `PolymorphicComponent`, `PolymorphicProps`, `ElementRef`, `ResolvedSlotProps`, `SlotRenderFn` (types) | Component / prop / slot shapes for typing wrappers           |
