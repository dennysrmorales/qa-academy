// @vitest-environment jsdom
// The bugs that live in the app UI rather than the API: flag on = bug visible, flag off = correct.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { AppId } from '../types'
import { createRuntime } from '../lab/runtime'
import type { LabRuntime } from '../lab/runtime'
import { LabProvider } from '../lab/LabContext'
import { BrowserFrame } from '../lab/browser/BrowserFrame'
import { APPS } from './registry'
import { one } from '../lab/db/sql'
import { SESSION_TOKENS } from '../lab/db/seed'

afterEach(cleanup)

async function mount(appId: AppId, path: string, flags: string[], setup?: (rt: LabRuntime) => Promise<void>) {
  const rt = await createRuntime({ flags })
  await setup?.(rt)
  render(
    <LabProvider runtime={rt}>
      <BrowserFrame appId={appId} initialPath={path} render={APPS[appId].render} />
    </LabProvider>,
  )
  return rt
}

describe('ShopLite UI', () => {
  const twoItems = async (rt: LabRuntime) => {
    await rt.request('shoplite', 'POST', '/api/cart/items', { productId: 1, quantity: 1 })
    await rt.request('shoplite', 'POST', '/api/cart/items', { productId: 4, quantity: 1 })
  }
  const removeFirst = async () => {
    const before = (await screen.findByTestId('total')).textContent
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0])
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1))
    await new Promise((r) => setTimeout(r, 20))
    return { before, after: screen.getByTestId('total').textContent }
  }

  it('SL5 off: totals update after Remove', async () => {
    await mount('shoplite', '/cart', [], twoItems)
    const { before, after } = await removeFirst()
    expect(after).not.toBe(before)
  })
  it('SL5 on: totals keep the removed item until reload', async () => {
    await mount('shoplite', '/cart', ['SL5'], twoItems)
    const { before, after } = await removeFirst()
    expect(after).toBe(before)
  })

  it('SL2 off: − is disabled at quantity 1', async () => {
    await mount('shoplite', '/cart', [], twoItems)
    const minus = await screen.findAllByRole('button', { name: /Decrease quantity/ })
    expect((minus[0] as HTMLButtonElement).disabled).toBe(true)
  })
  it('SL2 on: − can take the quantity below 1', async () => {
    const rt = await mount('shoplite', '/cart', ['SL2'], twoItems)
    const minus = await screen.findAllByRole('button', { name: /Decrease quantity/ })
    expect((minus[0] as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(minus[0])
    await waitFor(() => expect(one(rt.db, 'SELECT min(quantity) AS q FROM cart_items')?.q).toBe(0))
  })
})

describe('SignUp UI', () => {
  const submitWithBadEmail = async () => {
    fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Pat Doe' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password1' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Password1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    return screen.findByText(/Enter a valid email address/)
  }

  it('SU3 off: the email error is under the Email field', async () => {
    await mount('signup', '/register', [])
    const err = await submitWithBadEmail()
    expect(screen.getByLabelText('Email').getAttribute('aria-describedby')).toBe(err.id)
  })
  it('SU3 on: the email error appears under Full name', async () => {
    await mount('signup', '/register', ['SU3'])
    const err = await submitWithBadEmail()
    expect(screen.getByLabelText('Full name').getAttribute('aria-describedby')).toBe(err.id)
  })

  const loginLogoutBack = async () => {
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'dev@signup.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))
    await screen.findByRole('heading', { name: 'Log in' })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  }

  it('SU4 off: Back after logout sends you to the login page', async () => {
    await mount('signup', '/login', [])
    await loginLogoutBack()
    expect(await screen.findByText('Please log in to continue.')).toBeTruthy()
  })
  it('SU4 on: Back after logout still shows the profile', async () => {
    await mount('signup', '/login', ['SU4'])
    await loginLogoutBack()
    expect(await screen.findByRole('button', { name: 'Log out' })).toBeTruthy()
    expect(screen.queryByText('Please log in to continue.')).toBeNull()
  })
})

describe('TaskBoard UI', () => {
  const long = 'x'.repeat(62)
  it('TB4 off: the title field stops at 50 characters', async () => {
    await mount('taskboard', '/', [])
    fireEvent.click(await screen.findByRole('button', { name: '+ New task' }))
    const input = screen.getByLabelText('Title') as HTMLInputElement
    expect(input.maxLength).toBe(50)
    fireEvent.change(input, { target: { value: long } })
    expect(screen.getByText('50/50')).toBeTruthy()
  })
  it('TB4 on: the counter goes past the limit', async () => {
    await mount('taskboard', '/', ['TB4'])
    fireEvent.click(await screen.findByRole('button', { name: '+ New task' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: long } })
    expect(screen.getByText('62/50')).toBeTruthy()
  })

  it('TB7 on: the form itself still blocks an empty title (the bug is API-only)', async () => {
    const rt = await mount('taskboard', '/', ['TB7'])
    fireEvent.click(await screen.findByRole('button', { name: '+ New task' }))
    const before = Number(one(rt.db, 'SELECT count(*) AS n FROM tasks')?.n)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Title is required')).toBeTruthy()
    expect(Number(one(rt.db, 'SELECT count(*) AS n FROM tasks')?.n)).toBe(before)
  })

  const editThenCancel = async () => {
    const todo = await screen.findByRole('region', { name: 'To do' })
    fireEvent.click(within(todo).getByText('Buy birthday gift for Sam'))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Changed my mind' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await new Promise((r) => setTimeout(r, 20))
  }
  it('TB6 off: Cancel discards the edit', async () => {
    const rt = await mount('taskboard', '/', [])
    await editThenCancel()
    expect(one(rt.db, "SELECT count(*) AS n FROM tasks WHERE title = 'Changed my mind'")?.n).toBe(0)
  })
  it('TB6 on: Cancel saves the edit', async () => {
    const rt = await mount('taskboard', '/', ['TB6'])
    await editThenCancel()
    expect(one(rt.db, "SELECT count(*) AS n FROM tasks WHERE title = 'Changed my mind'")?.n).toBe(1)
  })
})

describe('BankLite UI', () => {
  const asBen = async (rt: LabRuntime) => {
    rt.cookies = { ...rt.cookies, banklite: SESSION_TOKENS.bank }
  }
  const fillTransfer = async () => {
    fireEvent.change(await screen.findByLabelText('To account number'), { target: { value: '4402-2001' } })
    fireEvent.change(screen.getByLabelText('Amount ($)'), { target: { value: '10' } })
  }
  const sentCount = (rt: LabRuntime) => Number(one(rt.db, "SELECT count(*) AS n FROM transactions WHERE counterparty = 'Transfer to 4402-2001'")?.n)

  it('BL7 off: Review transfer is a real button', async () => {
    await mount('banklite', '/transfer', [], asBen)
    await fillTransfer()
    expect(screen.getByRole('button', { name: 'Review transfer' })).toBeTruthy()
  })
  it('BL7 on: Review transfer is not a button (keyboard cannot reach it) but a mouse click still works', async () => {
    await mount('banklite', '/transfer', ['BL7'], asBen)
    await fillTransfer()
    expect(screen.queryByRole('button', { name: 'Review transfer' })).toBeNull()
    fireEvent.click(screen.getByText('Review transfer'))
    expect(await screen.findByRole('heading', { name: 'Check your transfer' })).toBeTruthy()
  })

  const doubleClickSend = async (flags: string[]) => {
    const rt = await mount('banklite', '/transfer', flags, asBen)
    await fillTransfer()
    fireEvent.click(screen.getByText('Review transfer'))
    const send = await screen.findByRole('button', { name: 'Send' })
    fireEvent.click(send)
    fireEvent.click(send)
    await screen.findByRole('heading', { name: 'Transfer complete' })
    await new Promise((r) => setTimeout(r, 20))
    return sentCount(rt)
  }
  it('BL8 off: Send is disabled while sending, so a double click sends once', async () => expect(await doubleClickSend([])).toBe(1))
  it('BL8 on: Send stays clickable, so a double click sends twice', async () => expect(await doubleClickSend(['BL8'])).toBe(2))
})
