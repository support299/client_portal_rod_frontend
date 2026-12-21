import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './common/auth/AuthContext'
import ProtectedRoute from './common/auth/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import SetPasswordPage from './pages/SetPasswordPage'
import Dashboard from './pages/Dashboard'
import AdminLayout from './pages/AdminLayout'
import PipelineSection from './components/admin/PipelineSection'
import LoansSection from './components/admin/LoansSection'
import ReportsSection from './components/admin/ReportsSection'
import TasksSection from './components/admin/TasksSection'
import LoanPage from './components/admin/LoanPage'
import AccessRequestsSection from './components/admin/AccessRequestsSection'
import ExceptionsSection from './components/admin/ExceptionsSection'
import DocumentsSection from './components/admin/DocumentsSection'
import DocumentTypesSection from './components/admin/DocumentTypesSection'
import MilestonesSection from './components/admin/MilestonesSection'
import NotesSection from './components/admin/NotesSection'
import CrmSection from './components/admin/CrmSection'
import UsersSection from './components/admin/UsersSection'
import BorrowersSection from './components/admin/BorrowersSection'
import ResourcesSection from './components/admin/ResourcesSection'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/set-password" element={<SetPasswordPage />} />

          {/* The borrower portal: / is the dashboard, /<section> a section (e.g. /documents?loan=12) */}
          <Route
            path="/:section?"
            element={
              <ProtectedRoute borrowerOnly>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute staffOnly>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="tasks" replace />} />
            <Route path="pipeline" element={<PipelineSection />} />
            <Route path="loans" element={<LoansSection />} />
            <Route path="reports" element={<ReportsSection />} />
            <Route path="tasks" element={<TasksSection />} />
            <Route path="loans/:loanId" element={<LoanPage />} />
            <Route path="access-requests" element={<AccessRequestsSection />} />
            <Route path="exceptions" element={<ExceptionsSection />} />
            <Route path="documents" element={<DocumentsSection />} />
            <Route path="document-types" element={<DocumentTypesSection />} />
            <Route path="resources" element={<ResourcesSection />} />
            <Route path="milestones" element={<MilestonesSection />} />
            <Route path="notes" element={<NotesSection />} />
            <Route path="crm" element={<CrmSection />} />
            <Route path="users" element={<UsersSection />} />
            <Route path="borrowers" element={<BorrowersSection />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
