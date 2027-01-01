// Fails (exit code 1) if the course or Lab content is inconsistent. Runs before every build.
import { checkContent } from '../src/content/check'
import { LESSONS, MODULES, TICKETS } from '../src/content'
import { ALL_FLAGS } from '../src/apps/flags'

const errors = checkContent()
if (errors.length) {
  console.error(`Content check failed with ${errors.length} problem(s):`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  process.exit(1)
}
console.log(`✓ Content check passed: ${MODULES.length} modules, ${LESSONS.length} lessons, ${TICKETS.length} tickets, ${ALL_FLAGS.length} bug flags, all consistent.`)
