export type Badge = { id: string; name: string; description: string; icon: string }

export const BADGES: Badge[] = [
  { id: 'first-bug', name: 'First Bug', description: 'File your first correct bug report', icon: '🐞' },
  { id: 'no-false-alarms', name: 'No False Alarms', description: 'Judge 5 no-bug tickets correctly in a row', icon: '🧘' },
  { id: 'eagle-eye', name: 'Eagle Eye', description: 'Find every planted bug in an exploratory session', icon: '🦅' },
  { id: 'api-ninja', name: 'API Ninja', description: 'Score 90+ on both API tickets', icon: '🥷' },
  { id: 'sql-sleuth', name: 'SQL Sleuth', description: 'Finish all SQL playground challenges and both DB check tickets', icon: '🔎' },
  { id: 'boundary-hunter', name: 'Boundary Hunter', description: 'Find BL1 (full-balance transfer) and SL2 (zero quantity)', icon: '🎯' },
  { id: 'reopened', name: 'Reopened', description: "Correctly reopen 3 'fixed' bugs", icon: '🔁' },
  { id: 'checkpoint-1', name: 'Checkpoint 1 Cleared', description: 'Finish Checkpoint 1 (QA-110), the Modules 1–4 exploratory session', icon: '🏁' },
  { id: 'checkpoint-2', name: 'Checkpoint 2 Cleared', description: 'Finish Checkpoint 2 (QA-208), the Modules 5–7 session that looks beneath the screen', icon: '🏁' },
  { id: 'checkpoint-3', name: 'Final Checkpoint Cleared', description: 'Finish Checkpoint 3 (QA-306), the Modules 8–10 release go/no-go session', icon: '🏆' },
  { id: 'automation-reader', name: 'Automation Reader', description: 'Pass module 9 with 90% or more', icon: '🤖' },
  { id: 'graduate', name: 'Graduate', description: 'Pass all modules and average 70+ across all 25 tickets', icon: '🎓' },
]

export const BADGE_XP = 50

export const LEVELS = [
  { name: 'Intern', xp: 0 },
  { name: 'Junior QA', xp: 400 },
  { name: 'QA Engineer', xp: 1200 },
  { name: 'Senior QA', xp: 2200 },
]
