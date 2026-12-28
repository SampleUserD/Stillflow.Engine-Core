# @stillflow/engine

**@stillflow/engine** is the zero-dependency transactional reactive state kernel and view-binding runtime for **Stillflow**.
It manages deterministic state commits via double-buffered transactions (`Kernel` & `Buffer`), compiles declarative view schemas (`ref`, `backref`, `local`, `link`, `is`), and synchronizes state changes with instantiated views in a single atomic pass.

## Features

- **Transactional Kernel & Buffered Commits**:
	- All mutations through Variable or Buffer are staged and applied atomically on engine.commit(), preventing intermediate inconsistent states.
	- Supports pluggable scheduling strategies (`strategy: (site) => void`), such as synchronous execution, `queueMicrotask`, or `requestAnimationFrame`, with built-in re-entrancy protection.
- **Declarative View Schemas & Operators**:
	- `ref(path)` — one-way reactive binding from state to view.
	- `backref(path)` — two-way binding propagating view mutations back into state during the before commit phase.
	- `local(value)` — view-scoped local values isolated from global state.
	• `link(nestedSchema)` & `is(factoryName)` — composable nested views and dynamic factory instantiation (`engine.instantiate(view, factories)`).
- **Pluggable Storage (`AbstractState`)**:
	• Ships with an in-memory Map-backed `State<T>` implementation (`read`, `write`, `remove`, `entries`, `from_entries`) and accepts any custom `AbstractState<T>` backend.
- **Zero Runtime Dependencies**: Pure TypeScript/ESNext implementation with full type inference across state keys and view schemas.

## Installation

```bash
npm install @stillflow/engine
```

## Quick Start

```ts
import { State, Stillflow } from '@stillflow/engine'
import operators from '@stillflow/engine/operators'

interface AppState {
  count: number
  user: { name: string }
}

// 1. Initialize state and engine
const state = new State<AppState>()
state.from_entries({
  count: 0,
  user: { name: 'Alice' },
})

const engine = new Stillflow(state)

// 2. Create typed variable handles
const count = engine.variable('count')

// 3. Compile a declarative view bound to state
const counterView = engine.compile({
  current: operators.ref('count'),
  editableCount: operators.backref('count'),
  label: operators.local('Clicks'),
})

// 4. Subscribe to post-commit updates
const unsubscribe = engine.on(() => {
  console.log('Committed state:', engine.entries())
})

// 5. Stage mutations and commit atomically
count.write(1)
engine.commit()

console.log(counterView.current) // 1
unsubscribe()
```

## Core API


| Export | Description |
| --- | --- |
| `Stillflow<T>` | Main orchestrator managing `Kernel`, `compile()`, `instantiate()`, `commit()`, `variable()`, `buffer()`, `bind()`, and `on()`. |
| `State<T>` | Default `Map`-based implementation of `AbstractState<T>`. |
| `Variable<T, K>` | Typed accessor for a single state key with `.read()`, `.write()`, `.remove()`, `.ref()`, and `.backref()`. |
| `Batcher` | Utility for coalescing multiple state mutations into batched commit cycles. |
| `operators` | Schema builders: `ref`, `backref`, `local`, `link`, and `is`. |
| `Buffer<T>` / Abstract | Type exports for custom commit buffers and state storage backends. |


## License

MIT