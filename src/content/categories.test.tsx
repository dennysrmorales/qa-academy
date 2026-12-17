// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { CATEGORIES } from '../types'
import type { BugReport } from '../types'
import { CATEGORY_HELP } from './categories'
import { GLOSSARY_BY_ID, MODULES, TICKETS } from './index'
import { matchReports } from '../lab/grading/grade'
import { emptyProgress, useProgress } from '../store/progress'

afterEach(cleanup)

const report = (category: string, area: string): BugReport =>
  ({ id: 'x', title: 't', steps: [], expected: '', actual: '', severity: '', priority: '', category, area }) as unknown as BugReport

describe('category definitions', () => {
  it('every category has a definition and a glossary entry', () => {
    for (const c of CATEGORIES) {
      expect(CATEGORY_HELP[c].definition.length).toBeGreaterThan(20)
      const id = `category-${c.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}`
      expect(GLOSSARY_BY_ID[id]?.term).toBe(`Bug category: ${c}`)
    }
    expect(GLOSSARY_BY_ID['bug-category']).toBeTruthy()
  })

  it('a second accepted category is a full match, like the main one', () => {
    const t = TICKETS.find((x) => x.answerKey.bugs.some((b) => b.flagId === 'BL5'))!
    const b = t.answerKey.bugs.find((x) => x.flagId === 'BL5')!
    expect(matchReports(t, [report('Search/Filter', b.area)]).matches[0].level).toBe('full')
    expect(matchReports(t, [report('Data display', b.area)]).matches[0].level).toBe('full')
    expect(matchReports(t, [report('Calculation', b.area)]).matches[0].level).toBe('half')
  })
})

describe('category help in the bug report form', () => {
  it('opens from the ? button and picking a category fills the dropdown', async () => {
    useProgress.setState({ ...emptyProgress(), quizAttempts: Object.fromEntries(MODULES.map((m) => [m.id, [100]])) })
    render(
      <MemoryRouter initialEntries={['/lab/QA-102']}>
        <App />
      </MemoryRouter>,
    )
    const tools = await screen.findByRole('complementary', { name: 'QA tools' }, { timeout: 5000 })
    fireEvent.click(within(tools).getByLabelText(/Reopen/))
    fireEvent.click(within(tools).getByRole('button', { name: '+ New bug report' }))
    fireEvent.click(within(tools).getByRole('button', { name: /What do the categories mean/ }))
    const panel = within(tools).getByRole('region', { name: 'Bug categories' })
    expect(within(panel).getByText(/Deleting a task deletes the one below it/)).toBeTruthy()
    fireEvent.click(within(panel).getByRole('button', { name: 'Use Calculation' }))
    expect((within(tools).getByLabelText('Category') as HTMLSelectElement).value).toBe('Calculation')
    expect(within(tools).queryByRole('region', { name: 'Bug categories' })).toBeNull()
    expect(within(tools).getByText(/Given valid input, a number/)).toBeTruthy()
  }, 20000)
})
