---
'praxis-kit': minor
---

`praxis-kit/solid` exports `composeProps` and its `SolidCompositionOptions` type, from
`universal-slots/solid`. Use it in an `asChild` render function to merge the component's props with
your own instead of letting one overwrite the other:

```tsx
<Button asChild>
  {(props) => <a {...composeProps(props, { href: '/home', class: 'link', onClick: track })} />}
</Button>
```

Classes are joined, styles merged, both handlers run (yours first) and both refs are called. Every
prop stays reactive.
