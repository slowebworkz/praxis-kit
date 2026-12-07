---
'praxis-kit': minor
---

`praxis-kit/svelte` exports `composeProps` and its `SvelteCompositionOptions` type, from
`universal-slots/svelte`. Use it in an `asChild` snippet to merge the component's props with your
own instead of letting one overwrite the other:

```svelte
<Polymorphic bundle={buttonBundle} asChild>
  {#snippet children(props)}
    <a {...composeProps(props, { href: '/home', class: 'link', onclick: track })}>Home</a>
  {/snippet}
</Polymorphic>
```

Classes are joined, styles merged, both `on` + lowercase handlers run (yours first) and attachments
from both sides are kept.
