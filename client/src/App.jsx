import { Navigate, Route, Routes } from 'react-router-dom';

import AppShell from './components/navigation/AppShell.jsx';
import RegisterPage from './pages/Register/RegisterPage.jsx';
import LoginPage from './pages/Login/LoginPage.jsx';
import OnboardingPage from './pages/Onboarding/OnboardingPage.jsx';
import TodayPage from './pages/Today/TodayPage.jsx';
import HabitsPage from './pages/Habits/HabitsPage.jsx';
import RemindersPage from './pages/Reminders/RemindersPage.jsx';
import UploadPrescriptionPage from './pages/UploadPrescription/UploadPrescriptionPage.jsx';
import AttendancePage from './pages/Attendance/AttendancePage.jsx';
import SettingsPage from './pages/Settings/SettingsPage.jsx';

// One route per page (ARCHITECTURE.md section 3).
// Route guards (signed in, onboarding done, profile on) are added with auth.
export default function App() {
  return (
    <Routes>
      {/* These three pages have no navigation. */}
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />

      {/* Everything inside AppShell gets the bottom nav or sidebar. */}
      <Route element={<AppShell />}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/reminders/upload" element={<UploadPrescriptionPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
