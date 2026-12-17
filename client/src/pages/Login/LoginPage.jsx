import { useState } from 'react';
import { Link } from 'react-router-dom';

import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import styles from '../../components/AuthLayout/AuthLayout.module.css';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';

const FIELD_ORDER = ['email', 'password'];

function findErrors({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Enter your email address';
  if (!password) errors.password = 'Enter your password';
  return errors;
}

export default function LoginPage() {
  const { login, sessionExpired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  function showFieldErrors(errors) {
    setFieldErrors(errors);
    focusFirstInvalidField(FIELD_ORDER, errors);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const errors = findErrors({ email, password });
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      // On success the route guard sees the signed-in user and leaves this page.
      await login({ email, password });
    } catch (error) {
      setSaving(false);
      if (error.fields) {
        showFieldErrors(error.fields);
      } else {
        // Wrong email or password, too many attempts, or the server is unreachable.
        setFormError(error.message);
      }
    }
  }

  return (
    <AuthLayout title="Log in">
      {sessionExpired && <Notice>Your session has ended. Please log in again.</Notice>}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />

        {formError && <Notice variant="danger">{formError}</Notice>}

        <Button type="submit" fullWidth loading={saving}>
          Log in
        </Button>
      </form>

      <p className={styles.muted}>
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
