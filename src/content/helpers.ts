import type { Question, QuestionType } from '../types'

/** Short constructor for questions so content files stay readable. */
export function q(
  id: string,
  type: QuestionType,
  prompt: string,
  options: string[],
  answer: number | number[],
  explanation: string,
): Question {
  return { id, type, prompt, options, answer, explanation }
}
