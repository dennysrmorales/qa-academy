import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Learn } from './pages/Learn'
import { ModulePage } from './pages/ModulePage'
import { LessonPage } from './pages/LessonPage'
import { QuizPage } from './pages/QuizPage'
import { LabBoard } from './pages/LabBoard'
import { TicketWorkspace } from './pages/TicketWorkspace'
import { ReportCardPage } from './pages/ReportCard'
import { Glossary } from './pages/Glossary'
import { SettingsPage } from './pages/Settings'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="learn" element={<Learn />} />
        <Route path="learn/:moduleId" element={<ModulePage />} />
        <Route path="learn/:moduleId/quiz" element={<QuizPage />} />
        <Route path="lesson/:lessonId" element={<LessonPage />} />
        <Route path="lab" element={<LabBoard />} />
        <Route path="lab/:ticketId/report/:attempt" element={<ReportCardPage />} />
        <Route path="glossary" element={<Glossary />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* The ticket workspace uses the full screen width */}
      <Route element={<Layout wide />}>
        <Route path="lab/:ticketId" element={<TicketWorkspace />} />
      </Route>
    </Routes>
  )
}
