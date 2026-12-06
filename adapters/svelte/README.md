# praxis-kit/svelte

Svelte 5 adapter for praxis-kit — polymorphic components with ARIA contracts, variant composition,
and structural child validation.

---

## Installation

```bash
pnpm add praxis-kit
```

Svelte 5.33.5 or later is a peer dependency:

```bash
pnpm add svelte
```

---

## Usage

```ts
// button.ts
import { createContractComponent } from 'praxis-kit/svelte'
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

export const buttonBundle = createContractComponent(buttonContract)
```

`defineContract` pins the config object to its own concrete type before it reaches
`createContractComponent` — the same object works unchanged if you pass it to another adapter's
`createContractComponent` instead. Skipping it and passing a plain object literal straight to
`createContractComponent` still works — `defineContract` is a naming/reuse convenience, not a
requirement.

Unlike the other adapters, **`createContractComponent` returns a plain bundle, not a component** —
Svelte components must come from `.svelte` files, a compile-time constraint. Render the bundle
through the shared `<Polymorphic>` component instead:

```svelte
<!-- Button.svelte -->
<script lang="ts">
  import Polymorphic from 'praxis-kit/svelte/Polymorphic.svelte'
  import { buttonBundle } from './button'
</script>

<Polymorphic bundle={buttonBundle} size="lg">Click me</Polymorphic>
<Polymorphic bundle={buttonBundle} as="a" href="/home">Home</Polymorphic>
```

Pass `asChild` with a snippet as `children` to render it instead of the host element, receiving the
fully resolved props:

```svelte
<Polymorphic bundle={buttonBundle} asChild>
  {#snippet children(props)}
    <a href="/home" {...props}>Home</a>
  {/snippet}
</Polymorphic>
```

Spreading `props` lets them overwrite your own `class` and handlers, or yours overwrite theirs,
depending on the order. To merge the two instead, use `composeProps`:

```svelte
<script lang="ts">
  import Polymorphic from 'praxis-kit/svelte/Polymorphic.svelte'
  import { composeProps } from 'praxis-kit/svelte'
</script>

<Polymorphic bundle={buttonBundle} asChild>
  {#snippet children(props)}
    <a {...composeProps(props, { href: '/home', class: 'link', onclick: track })}>Home</a>
  {/snippet}
</Polymorphic>
```

Your props win, except that classes are joined (the component's first, duplicates dropped), styles
are merged into one string (yours win per property), and both handlers run (yours first).
Attachments from both sides are kept. Only `on` + lowercase keys (`onclick`) are chained as
handlers: `props` keeps the casing the caller used, so an `onClick` there is an ordinary prop and
yours replaces it. Pass `{ eventPolicy: 'skip-source-on-default-prevented' }` as the third argument
to skip the component's handler once yours calls `preventDefault`. `composeProps` comes from
[`universal-slots/svelte`](https://www.npmjs.com/package/universal-slots).

`<Polymorphic>` is intentionally **generic-erased** at the component boundary — one physical
`.svelte` file serves every bundle's variants/props shape, so its own `children` type can't be
`Polymorphic<G1>` vs. `Polymorphic<G2>` per call site the way a generic React component can be.
Bundle-specific prop precision is recovered on your side of the boundary instead, by typing your
snippet's parameter explicitly:

```ts
{#snippet children(props: ResolvedSlotProps<GenericsOf<typeof buttonBundle>>)}
```

### Composition styling paths

With `compose.with`, styling resolves one of two ways:

- **Combined path** — the target is a Praxis bundle (it retains styling metadata). Partner and
  primary styling resolve once through the shared pipeline, in contribution order, and the partner's
  own separately-resolved class is superseded.
- **Fallback path** — the target is bundle-shaped but has no retained metadata. The partner is
  rendered with `asChild` and its slot props are merged onto the primary's element, classes joined
  without duplicates.

On both paths the rest of the partner's props merge with the primary's as `composeProps` merges them
(above): the primary's own props win, both handlers run (the primary's first, the partner's skipped
once the primary's calls `preventDefault`), and styles merge into one string. On an element target
the partner's camelCase handlers are lowercased first, as the primary's are.

Both paths agree on base classes, the caller class, a `class` supplied through `compose.defaults`,
explicit primary variant values affecting the primary contribution, single handler delivery, and
explicit `asChild` precedence. They intentionally differ in how the partner's own variants are
selected: on the combined path, a variant the partner declares (shared with the primary or
partner-only) is selected from the composing component's props whenever `compose.with` exists, so
`allProps` gates only ordinary prop forwarding. The fallback has no partner metadata and only
reaches the partner through `allProps`. Both behaviours are pinned in `src/Polymorphic.test.ts` →
"composition styling".

### Event handlers vs. component callbacks

On a rendered host element (and on the component-reference `as` path's DOM output), every
`on`-prefixed prop is treated as a **native DOM event handler**. A camelCase `onClick` is lowercased
to `onclick` so Svelte binds it; any other `on`-prefixed name — including a component-level callback
such as `onValueChange` — gets the same treatment, so it is bound as a listener for a DOM event of
that name and is **never called as a plain callback**.

To pass a component-level callback through a bundle:

- Use `asChild`. Your snippet receives the props exactly as authored (`onValueChange` keeps its name
  and value), and you decide how to use them.
- Or name the callback without an `on` prefix (for example `valueChange`).

This is an API constraint of rendering through `<svelte:element>`, not an implementation detail. It
is pinned by `src/event-normalization.test.ts`.

---

## Exports

| Export                                    | Description                                                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `createContractComponent`                 | Factory: styling + ARIA enforcement + children validation — returns a bundle, not a component               |
| `composeProps`                            | Merges an `asChild` snippet's props with your own, from `universal-slots/svelte`                            |
| `SvelteCompositionOptions` (type)         | `composeProps`'s third argument: `eventPolicy`, `mergeEvent`, `mergeClass`, `mergeStyle`                    |
| `./Polymorphic.svelte`                    | The component every bundle renders through (separate subpath — a `.svelte` file, not a JS export)           |
| `SvelteFactoryOptions` (type)             | Factory options with Svelte-specific extensions                                                             |
| `BuiltRuntime` / `AnyBuiltRuntime` (type) | The bundle `createContractComponent` returns                                                                |
| `GenericsOf<T>` (type)                    | Recovers bundle generics, including the direct partner’s own props/variants when `compose.allProps` is true |
| `ResolvedSlotProps<G>` (type)             | Props an `asChild` snippet receives — annotate with `ResolvedSlotProps<GenericsOf<typeof bundle>>`          |
| `PolymorphicComponentProps` (type)        | Props of `<Polymorphic>` itself, for wrapping it                                                            |
