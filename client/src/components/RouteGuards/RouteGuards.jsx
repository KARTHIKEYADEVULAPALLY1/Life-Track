import { Navigate, Outlet } from 'react-router-dom';

import { useAuth } from '../../context/AuthContext.jsx';
import AuthLayout from '../AuthLayout/AuthLayout.jsx';
import Button from '../Button/Button.jsx';
import Notice from '../Notice/Notice.jsx';

// Route guards decide which pages a visitor may open. Each one wraps a group of
// routes in App.jsx and either shows them (<Outlet />) or sends the visitor elsewhere.
// The server still checks every request; guards only keep the screens tidy.

// Shown by every guard until the app knows whether someone is signed in.
function SessionCheck({ children }) {
  const { status, retry } = useAuth();

  if (status === 'loading') {
    return (
      <AuthLayout title="Loading…">
        <p role="status">Checking whether you are signed in.</p>
      </AuthLayout>
    );
  }

  if (status === 'error') {
    return (
      <AuthLayout title="Can't reach LifeTrack">
        <Notice
          variant="danger"
          action={
            <Button variant="secondary" onClick={retry}>
              Retry
            </Button>
          }
        >
          Cannot reach the server. Check your connection and try again.
        </Notice>
      </AuthLayout>
    );
  }

  return children;
}

function whereToSend(user) {
  if (!user) return '/login';
  return user.onboardingCompleted ? '/' : '/onboarding';
}

// Register and Login: only for visitors who are not signed in.
export function GuestOnly() {
  const { user } = useAuth();
  return (
    <SessionCheck>{user ? <Navigate to={whereToSend(user)} replace /> : <Outlet />}</SessionCheck>
  );
}

// Onboarding: only for a signed-in user who has not finished it.
export function OnboardingOnly() {
  const { user } = useAuth();
  const allowed = user && !user.onboardingCompleted;
  return (
    <SessionCheck>
      {allowed ? <Outlet /> : <Navigate to={whereToSend(user)} replace />}
    </SessionCheck>
  );
}

// Prescription reading: only for adults (the Gemini API terms require users of the
// AI feature to be 18 or older). Sits inside AppOnly, so a user is always signed in here.
// The server enforces the same rule; this only keeps the screen out of reach.
export function AdultOnly() {
  const { user } = useAuth();
  return user.isAdult ? <Outlet /> : <Navigate to="/reminders" replace />;
}

// Prescription reading also needs the Medicine profile. Sits inside AdultOnly.
// The server answers 404 without it; this only keeps the screen out of reach.
export function MedicineOnly() {
  const { user } = useAuth();
  return user.profiles.includes('medicine') ? <Outlet /> : <Navigate to="/reminders" replace />;
}

// Attendance: only for users with the Student profile. Sits inside AppOnly, so a user is
// always signed in here. The server answers 404 to the same requests; this only keeps the
// screen out of reach.
export function StudentOnly() {
  const { user } = useAuth();
  return user.profiles.includes('student') ? <Outlet /> : <Navigate to="/" replace />;
}

// The app itself: only for a signed-in user who has finished onboarding.
export function AppOnly() {
  const { user } = useAuth();
  const allowed = user && user.onboardingCompleted;
  return (
    <SessionCheck>
      {allowed ? <Outlet /> : <Navigate to={whereToSend(user)} replace />}
    </SessionCheck>
  );
}
