import { describe, expect, it } from 'vitest'
import { pasteSteps, splitSteps } from './steps'

describe('splitSteps', () => {
  it('strips numbering, bullets and blank lines', () => {
    const text = '1. Sign in to ShopLite\r\n2) Search for "Desk Lamp"\n\n  - Open the cart\n* Set quantity to -7\n• Press Enter\nStep 6: Look at the total\n10 items in the cart'
    expect(splitSteps(text)).toEqual(['Sign in to ShopLite', 'Search for "Desk Lamp"', 'Open the cart', 'Set quantity to -7', 'Press Enter', 'Look at the total', '10 items in the cart'])
  })
  it('keeps negative numbers and hyphens inside a step', () => {
    expect(splitSteps('-7 in the quantity box\nre-open the cart')).toEqual(['-7 in the quantity box', 're-open the cart'])
  })
})

describe('pasteSteps', () => {
  const list = '1. A\n2. B\n3. C'
  it('leaves single-line pastes to the input', () => {
    expect(pasteSteps(['', ''], 0, 'just one step')).toBeNull()
    expect(pasteSteps(['', ''], 0, '1. one\n\n')).toBeNull()
  })
  it('fills an empty form and drops the leftover empty step', () => {
    expect(pasteSteps(['', ''], 0, list)).toEqual(['A', 'B', 'C'])
  })
  it('inserts at the box pasted into, keeping steps around it', () => {
    expect(pasteSteps(['First', '', 'Last'], 1, list)).toEqual(['First', 'A', 'B', 'C', 'Last'])
  })
  it('goes after a box that already has text', () => {
    expect(pasteSteps(['First', 'Second'], 0, list)).toEqual(['First', 'A', 'B', 'C', 'Second'])
  })
})
