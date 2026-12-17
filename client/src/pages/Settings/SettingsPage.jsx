import { useState } from 'react';

import Button from '../../components/Button/Button.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import PagePlaceholder from '../../components/PagePlaceholder/PagePlaceholder.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import styles from './SettingsPage.module.css';

// Only the Account section exists so far. The other sections come with their features.
export default function SettingsPage() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');

  async function handleLogout() {
    setError('');
    setLoggingOut(true);
    try {
      // On success the route guard sees there is no user and shows Login.
      await logout();
    } catch (logoutError) {
      setLoggingOut(false);
      setError(logoutError.message);
    }
  }

  return (
    <PagePlaceholder title="Settings">
      <section className={styles.card} aria-labelledby="account-heading">
        <h2 id="account-heading">Account</h2>
        <dl className={styles.details}>
          <dt>Name</dt>
          <dd>{user.name}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </dl>

        {error && <Notice variant="danger">{error}</Notice>}

        <div>
          <Button variant="secondary" loading={loggingOut} onClick={handleLogout}>
            Log out
          </Button>
        </div>
      </section>
    </PagePlaceholder>
  );
}
