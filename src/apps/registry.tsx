import type { ReactNode } from 'react'
import type { AppId } from '../types'
import { ShopLiteApp } from './shoplite/ShopLiteApp'
import { SignUpApp } from './signup/SignUpApp'
import { TaskBoardApp } from './taskboard/TaskBoardApp'
import { BankLiteApp } from './banklite/BankLiteApp'

export type AppMeta = { id: AppId; name: string; tagline: string; dot: string; startPath: string; render: () => ReactNode }

export const APPS: Record<AppId, AppMeta> = {
  shoplite: { id: 'shoplite', name: 'ShopLite', tagline: 'E-commerce', dot: 'bg-orange-500', startPath: '/', render: () => <ShopLiteApp /> },
  signup: { id: 'signup', name: 'SignUp', tagline: 'Accounts', dot: 'bg-teal-600', startPath: '/', render: () => <SignUpApp /> },
  taskboard: { id: 'taskboard', name: 'TaskBoard', tagline: 'Kanban to-do', dot: 'bg-sky-500', startPath: '/', render: () => <TaskBoardApp /> },
  banklite: { id: 'banklite', name: 'BankLite', tagline: 'Banking', dot: 'bg-emerald-500', startPath: '/login', render: () => <BankLiteApp /> },
}
