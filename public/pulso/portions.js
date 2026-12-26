// The caller checks eligibility and supplies the user's own daily target.
// This function only scales servings of the four selected recipes.
export function fitMenu(slots, target, kcalByDish) {
  if (!Array.isArray(slots)) return slots
  const result = slots.map(s => s && {...s})
  if (slots.length !== 4 || !Number.isFinite(target) || target <= 0 || !kcalByDish) return result

  const free = []
  let fixed = 0, base = 0
  for (const [i, slot] of slots.entries()) {
    if (!slot || !Object.hasOwn(kcalByDish, slot.id) || !(slot.qty > 0 && slot.qty <= 10)
        || !Number.isFinite(slot.qty) || !Number.isInteger(4 * slot.qty)) return result
    const kcal = kcalByDish[slot.id]
    if (!Number.isFinite(kcal) || kcal <= 0) return result
    if (slot.pin) fixed += slot.qty * kcal
    else {
      free.push({i, kcal})
      base += kcal
    }
  }
  if (!free.length || !Number.isFinite(base + fixed)) return result

  const need = target - fixed
  const ceiling = need > base * 1.75 ? 2 : 1.75
  // A large recipe can be shared across two meals. Offer half a portion only
  // when three quarters of every adjustable recipe would exceed the budget.
  const floor = need < base * 0.75 ? 0.5 : 0.75
  const ideal = Math.max(floor, Math.min(ceiling, need / base))
  const amounts = []
  let best = Infinity
  // Search quarter portions. Keep adjustable portions within half a serving
  // of one another. Prefer a more even meal plan over tiny gains in precision.
  function search(n, energy, imbalance, low, high) {
    if (n === free.length) {
      const score = Math.abs(energy - need) + 40 * imbalance
      if (score < best) {
        best = score
        free.forEach(({i}, j) => { result[i].qty = amounts[j] })
      }
      return
    }
    for (let q = low; q <= high; q += 0.25) {
      amounts[n] = q
      search(n + 1, energy + q * free[n].kcal, imbalance + (q - ideal) ** 2,
        Math.max(low, q - 0.5), Math.min(high, q + 0.5))
    }
  }
  search(0, 0, 0, floor, ceiling)
  return result
}
