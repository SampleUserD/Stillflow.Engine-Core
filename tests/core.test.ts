import { describe, expect, it, vi } from 'vitest'
import { State, Stillflow } from '../src/index'
import operators from '../src/operators'

interface TestSchema {
  count: number
  title: string
  flag: boolean
}

describe('@stillflow/engine', () => {
  it('1. State: корректно выполняет write, read, remove, entries и from_entries', () => {
    const state = new State<TestSchema>()
    state.from_entries({
      count: 10,
      title: 'Initial',
      flag: false,
    })

    expect(state.read('count')).toBe(10)
    expect(state.read('title')).toBe('Initial')

    state.write('count', 42)
    expect(state.read('count')).toBe(42)

    expect(state.entries()).toEqual({
      count: 42,
      title: 'Initial',
      flag: false,
    })

    state.remove('flag')
    expect(state.read('flag')).toBeUndefined()
  })

  it('2. Stillflow + Variable: буферизует изменения и применяет их атомарно при commit()', () => {
    const state = new State<TestSchema>()
    state.from_entries({ count: 0, title: 'Hello', flag: true })

    const engine = new Stillflow(state)
    const count = engine.variable('count')
    const title = engine.variable('title')

    const listener = vi.fn()
    const off = engine.on(listener)

    count.write(5)
    title.write('World')

    // До commit() изменения буферизованы и слушатель ещё не вызван
    expect(listener).not.toHaveBeenCalled()

    engine.commit()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(count.read()).toBe(5)
    expect(title.read()).toBe('World')
    expect(engine.entries()).toEqual({ count: 5, title: 'World', flag: true })

    off()
    count.write(99)
    engine.commit()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(count.read()).toBe(99)
  })

  it('3. compile() + ref / backref / local: синхронизирует состояние и View в обе стороны', () => {
    const state = new State<TestSchema>()
    state.from_entries({ count: 1, title: 'Counter', flag: false })

    const engine = new Stillflow(state)
    const countVar = engine.variable('count')

    const view = engine.compile({
      displayCount: countVar.ref(),
      editableCount: countVar.backref(),
      staticLabel: operators.local('Static'),
    })

    expect(view.staticLabel).toBe('Static')

    // Обновление из State -> View (ref)
    countVar.write(10)
    engine.commit()
    expect(view.displayCount).toBe(10)
    expect(view.editableCount).toBe(10)

    // Обратная запись из View -> State (backref)
    view.editableCount = 25
    engine.commit()
    expect(countVar.read()).toBe(25)
    expect(view.displayCount).toBe(25)
  })


  it('4. Поддерживает кастомную стратегию планирования и защиту от повторного входа в commit()', () => {
    const state = new State<TestSchema>()
    state.from_entries({ count: 0, title: 'Async', flag: false })

    const scheduled: Array<() => void> = []
    const engine = new Stillflow(state, {
      strategy: (site) => scheduled.push(site),
    })

    const count = engine.variable('count')
    count.write(7)
    engine.commit()

    // Повторный вызов commit() во время активного планирования игнорируется
    engine.commit()
    expect(scheduled).toHaveLength(1)
    expect(state.read('count')).toBe(0)

    // Выполняем запланированный батч
    scheduled[0]()
    expect(state.read('count')).toBe(7)
  })

  it('5. Buffer: позволяет изолированно накапливать изменения и подключать их через bind()', () => {
    const state = new State<TestSchema>()
    state.from_entries({ count: 1, title: 'Buf', flag: false })

    const engine = new Stillflow(state)
    const buf = engine.buffer()
    buf.write('count', 100)
    buf.write('title', 'CommittedFromBuffer')

    engine.bind(buf)
    engine.commit()

    expect(engine.entries()).toEqual({
      count: 100,
      title: 'CommittedFromBuffer',
      flag: false,
    })
  })
})
