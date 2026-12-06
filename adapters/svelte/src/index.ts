export { createContractComponent } from './create-contract-component'
// Merges an `asChild` snippet's props with the target's own; the web, lit and solid adapters
// re-export their universal-slots helpers the same way.
export { composeProps } from 'universal-slots/svelte'
export type { SvelteCompositionOptions } from 'universal-slots/svelte'
export type {
  FactoryOptions,
  ElementType,
  EmptyRecord,
  PolymorphicGenerics,
} from '@praxis-kit/core'
export type { SvelteFactoryOptions } from './svelte-options'
// Curated consumer surface only. The Svelte adapter's return value is a rich bundle object (not an
// opaque component), so it needs a few more types exposed than the VDOM adapters — but the runtime
// plumbing (`Runtime`, `TagResolver`/`PropsResolver`/`ClassResolver`, `RuntimeOptions`,
// `NormalizedOptions`, `ResolvedProps`, `WithChildRules`, …) stays internal. `./types` re-exports
// all of it; do not widen this back to `export type * from './types'`.
export type {
  BuiltRuntime,
  AnyBuiltRuntime,
  GenericsOf,
  ResolvedSlotProps,
  PolymorphicComponentProps,
} from './types'
