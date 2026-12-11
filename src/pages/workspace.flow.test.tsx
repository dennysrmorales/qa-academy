// @vitest-environment jsdom
// End to end through the real UI: reproduce a bug in ShopLite, file a report, submit, read the report card.
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { MODULES } from '../content'
import { emptyProgress, useProgress } from '../store/progress'

beforeEach(() => {
  useProgress.setState({ ...emptyProgress(), quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])) })
})

describe('Lab workspace flow', () => {
  it('QA-102: the double coupon shows in the app, and a good report scores well', async () => {
    render(
      <MemoryRouter initialEntries={['/lab/QA-102']}>
        <App />
      </MemoryRouter>,
    )
    const app = await screen.findByRole('main', { name: 'Staging app' }, { timeout: 5000 })

    // Reproduce: add the mug, apply SAVE10, see two discount lines.
    fireEvent.click(await within(app).findByText('Ceramic Mug'))
    fireEvent.click(await within(app).findByRole('button', { name: 'Add to cart' }))
    fireEvent.click(await within(app).findByRole('link', { name: 'View cart' }))
    fireEvent.change(await within(app).findByLabelText('Coupon code'), { target: { value: 'SAVE10' } })
    fireEvent.click(within(app).getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(within(app).getAllByText('Discount (SAVE10)')).toHaveLength(2))

    // Verdict + report.
    const tools = screen.getByRole('complementary', { name: 'QA tools' })
    fireEvent.click(within(tools).getByLabelText(/Reopen/))
    fireEvent.click(within(tools).getByRole('button', { name: '+ New bug report' }))
    fireEvent.change(within(tools).getByLabelText('Title'), { target: { value: 'SAVE10 coupon is applied twice: $4.00 off a $20.00 mug instead of $2.00' } })
    fireEvent.change(within(tools).getByLabelText('Step 1'), { target: { value: 'Add Ceramic Mug ($20.00) to the cart' } })
    fireEvent.change(within(tools).getByLabelText('Step 2'), { target: { value: 'Apply coupon SAVE10' } })
    fireEvent.change(within(tools).getByLabelText('Expected result'), { target: { value: 'One 10% discount of $2.00' } })
    fireEvent.change(within(tools).getByLabelText('Actual result'), { target: { value: 'Two discount lines, $4.00 off in total (20%)' } })
    fireEvent.change(within(tools).getByLabelText('Severity'), { target: { value: 'Major' } })
    fireEvent.change(within(tools).getByLabelText('Priority'), { target: { value: 'P2' } })
    fireEvent.change(within(tools).getByLabelText('Category'), { target: { value: 'Calculation' } })
    fireEvent.change(within(tools).getByLabelText('Affected area'), { target: { value: 'Cart total' } })
    fireEvent.click(within(tools).getByRole('button', { name: 'Save report' }))
    await within(tools).findByText(/SAVE10 coupon is applied twice/)

    // Submit.
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit for grading' }))

    await screen.findByRole('heading', { name: 'Fixed? Coupon applied twice' })
    expect(screen.getByText('Found')).toBeTruthy()
    const attempts = useProgress.getState().ticketAttempts['QA-102']
    expect(attempts).toHaveLength(1)
    expect(attempts[0].score).toBeGreaterThanOrEqual(90)
    expect(useProgress.getState().drafts['QA-102']).toBeUndefined()
  }, 20000)
})
