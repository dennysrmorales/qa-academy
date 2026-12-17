// What each bug category means, written to match how the answer keys use them.
// Shown next to the Category dropdown in the bug report form and in the Glossary.
import type { Category } from '../types'

export type CategoryHelp = {
  /** One line: what is wrong when a bug is in this category. */
  definition: string
  /** A short example, ideally one of the practice apps' bugs. */
  example: string
  /** How to tell it apart from the category it is most often confused with. */
  notTo?: string
}

export const CATEGORY_HELP: Record<Category, CategoryHelp> = {
  Validation: {
    definition: 'The rules for what input is allowed are wrong: bad input gets through, good input is rejected, or the rule enforced differs from the rule shown.',
    example: 'Quantity 0 or −2 is accepted; "anna@" is accepted as an email; transferring exactly your full balance is rejected.',
    notTo: 'Not Calculation: if the math is right for the value that got in (−2 × $20 = −$40), the problem is that −2 was allowed at all.',
  },
  Calculation: {
    definition: 'Given valid input, a number, total, discount or threshold comes out wrong.',
    example: 'SAVE10 takes 20% off instead of 10%; free shipping starts at $50 instead of $100.',
    notTo: 'Not Validation: the input was fine, the arithmetic or business rule is wrong.',
  },
  'UI/Layout': {
    definition: 'Something looks wrong or is in the wrong place. A single screenshot shows the problem.',
    example: 'An error message appears under the wrong field; a long title overflows and breaks the card.',
    notTo: 'Not UI/State: Layout is wrong even when nothing is happening; State goes wrong after you do something.',
  },
  'UI/State': {
    definition: 'The screen or a control reacts wrongly to an action: it doesn’t update, shows stale values, or a button does something other than what it says.',
    example: 'Removing an item doesn’t update the cart total until you refresh; pressing Cancel still saves your edits.',
    notTo: 'Not Data display: State is about what happens after an action on screen; Data display is wrong even on a fresh page load.',
  },
  'Data not saved': {
    definition: 'The app says it worked, but the change never reaches the database. It disappears after a refresh.',
    example: 'A transfer shows "Success" but the balance in the database doesn’t change; a task moved to Done jumps back after refresh.',
    notTo: 'Not Data: here nothing was stored; in Data the wrong thing was stored.',
  },
  'Data display': {
    definition: 'The data stored is correct, but what the page shows is wrong, missing or in the wrong order, even on a fresh load.',
    example: 'Order history is missing the newest order; transaction history is sorted oldest first.',
    notTo: 'Check the Database tab: if the database is right and only the page is wrong, it’s Data display.',
  },
  'Search/Filter': {
    definition: 'A search box, filter or sort that you use returns the wrong results.',
    example: 'Searching "mug" finds nothing but "Mug" works; the Overdue filter includes tasks due today.',
  },
  'Data/Dates': {
    definition: 'A date or time is saved, calculated or shown wrong, often because of time zones or off-by-one days.',
    example: 'A due date chosen as the 15th is saved as the 14th.',
  },
  Data: {
    definition: 'The data stored is changed wrongly: the wrong record is updated or deleted, or values are corrupted.',
    example: 'Deleting a task deletes the one below it (the database shows the wrong row gone).',
    notTo: 'Not Data display: after a refresh the page matches the database, and the database itself is wrong.',
  },
  'Wrong status code': {
    definition: 'An API answers with the wrong HTTP status code for what happened.',
    example: 'Invalid input returns 500 Internal Server Error instead of 400 Bad Request.',
  },
  'Security/Permissions': {
    definition: 'Someone can see or do something they shouldn’t, or a protection can be bypassed.',
    example: 'After logout, Back still shows the profile; a password reset link works twice; the API accepts what the UI blocks.',
  },
  Performance: {
    definition: 'Something works but is too slow, or slows down badly with more data or users.',
    example: 'The order history takes 8 seconds to load with 500 orders.',
  },
  Accessibility: {
    definition: 'People using a keyboard, screen reader, zoom or other assistive technology can’t use something.',
    example: 'A button can’t be reached with Tab; an icon button has no label for screen readers.',
  },
  Other: {
    definition: 'Only when nothing else fits. If you pick it, look again: most bugs fit a more specific category.',
    example: '',
  },
}

/** Two questions that settle most choices. */
export const CATEGORY_TIPS = [
  'Is the database wrong, or only the screen? Check the Database tab. Database wrong → Data, Data not saved or Data/Dates. Only the screen → Data display or a UI category.',
  'Label the first thing that went wrong, not the visible result. Bad input got in → Validation, even if the total then looks wrong.',
]
