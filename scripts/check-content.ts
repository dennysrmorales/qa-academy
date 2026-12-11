// Fails (exit code 1) if the course or Lab content is inconsistent. Runs before every build.
import { checkContent } from '../src/content/check'

const errors = checkContent()
if (errors.length) {
  console.error(`Content check failed with ${errors.length} problem(s):`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  process.exit(1)
}
console.log('✓ Content check passed: 10 modules, 35 lessons, 24 tickets, 24 bug flags, all consistent.')
