import assert from 'node:assert/strict'
import {makeWeek, nutrition, shopping} from '../public/pulso/food.js'
import {dishes} from '../public/pulso/food-data.js'
import {fitMenu} from '../public/pulso/portions.js'

const days = Array.from({length:7}, (_, i) => '2026-01-0' + (i + 1))
const kcal = Object.fromEntries(Object.entries(dishes).map(([id, dish]) => [id, nutrition(dish.parts).kcal]))
const energy = items => items.reduce((sum, s) => sum + kcal[s.id] * s.qty, 0)
const week = makeWeek(days)
const original = structuredClone(week)
for (const target of [1900, 2200, 2400]) {
  const plan = {}
  const ingredients = {}
  for (const day of days) {
    const list = plan[day] = fitMenu(week[day], target, kcal)
    assert.deepEqual(list.map(s => s.id), week[day].map(s => s.id))
    assert.ok(Math.abs(energy(list) - target) < 30)
    assert.deepEqual(fitMenu(list, target, kcal), list)
    const sizes = list.map(s => s.qty)
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 0.5)
    for (const {id, qty} of list) {
      assert.ok(qty >= 0.75 && qty <= 1.75 && Number.isInteger(qty * 4))
      for (const [item, grams] of Object.entries(dishes[id].parts)) {
        ingredients[item] = (ingredients[item] || 0) + grams * qty
      }
    }
  }
  assert.deepEqual(Object.fromEntries(shopping(plan).map(r => [r.id, r.need])), ingredients)
  assert.deepEqual(week, original)
}

const stamped = week[days[0]].map(s => ({...s, time:'12:30'}))
const locked = stamped.map(s => ({...s, pin:true, qty:1.5}))
assert.deepEqual(fitMenu(locked, 2200, kcal), locked)
const partial = [locked[0], ...stamped.slice(1)]
const fit = fitMenu(partial, 2400, kcal)
assert.notEqual(fit[0], partial[0])
assert.deepEqual(fit[0], locked[0])
assert.ok(fit.every(s => s.time === '12:30'))
assert.ok(Math.abs(energy(fit) - 2400) < 40)
for (const invalid of [undefined, null, 0, -5, Infinity, NaN, '1900']) {
  assert.deepEqual(fitMenu(stamped, invalid, kcal), stamped)
}
for (const s of [null, {id:'unknown',qty:1}, {id:'azul',qty:NaN}]) {
  const incomplete = [s, ...stamped.slice(1)]
  assert.deepEqual(fitMenu(incomplete, 2400, kcal), incomplete)
}
assert.deepEqual(fitMenu(stamped, 2400, {}), stamped)
const synthetic = stamped.map(s => ({...s, id:'equal'}))
for (const [target, expected] of [[1800, 0.75], [2400, 1], [3600, 1.5], [4800, 2]]) {
  const matched = fitMenu(synthetic, target, {equal:600})
  assert.ok(matched.every(s => s.qty === expected))
}
console.log('Portions passed · daily targets, meal variety, pins, missing input, serving bounds and grocery totals')
