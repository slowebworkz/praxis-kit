---
'praxis-kit': minor
---

`praxis-kit/web` and `praxis-kit/lit` export `composeElement` and `composeSlottedChild`, with their
types, from `universal-slots/web`. Use them to add attributes, classes, styles, properties and event
listeners to an element you don't own, such as a contract component's host or a slotted child,
without overwriting what is already there:

```ts
const handle = composeElement(button, {
  attrs: { 'data-track': 'cta' },
  class: 'highlight',
  on: { click: track },
})

handle.dispose() // removes only what this call added
```

Attributes, inline styles and properties the element sets itself win over the composed ones, and
`dispose()` leaves them in place. A contract component's own attributes no longer outlive a composed
layer's `dispose()`.
