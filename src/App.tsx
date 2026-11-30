import { HashRouter, Route, Routes } from 'react-router-dom'
import AuthGate from './auth/AuthGate'
import LogoutButton from './auth/LogoutButton'
import Layout from './layout/Layout'
import AccountsPage from './features/accounts/AccountsPage'
import { VaultProvider } from './features/accounts/VaultContext'
import ApprovalPage from './features/approval/ApprovalPage'
import ContactsPage from './features/contacts/ContactsPage'
import DiaryPage from './features/diary/DiaryPage'
import HomePage from './features/home/HomePage'
import SettingsPage from './features/settings/SettingsPage'
import SuppliesPage from './features/supplies/SuppliesPage'
import WorkLogsPage from './features/worklogs/WorkLogsPage'

export default function App() {
  return (
    <AuthGate>
      <VaultProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout footer={<LogoutButton />} />}>
            <Route index element={<HomePage />} />
            <Route path="approval" element={<ApprovalPage />} />
            <Route path="contacts" element={<ContactsPage />} />
            <Route path="accounts" element={<AccountsPage />} />
            <Route path="supplies" element={<SuppliesPage />} />
            <Route path="worklogs" element={<WorkLogsPage />} />
            <Route path="diary" element={<DiaryPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </HashRouter>
      </VaultProvider>
    </AuthGate>
  )
}
