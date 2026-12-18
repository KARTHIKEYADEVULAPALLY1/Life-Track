import { useState } from 'react';
import { Link } from 'react-router-dom';

import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import styles from '../../components/AuthLayout/AuthLayout.module.css';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import RadioGroupField from '../../components/FormField/RadioGroupField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';

const FIELD_ORDER = ['name', 'email', 'password', 'isAdult'];

// Both answers are allowed. Only prescription reading needs "Yes".
const AGE_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
];

// The same rules as the server (docs/API.md section 2), checked first in the
// browser so the user gets an answer without waiting. The server checks again.
function findErrors({ name, email, password, isAdult }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Enter your name';
  if (!email.trim()) errors.email = 'Enter your email address';
  if (password.length < 8 || password.length > 72) errors.password = 'Use 8 to 72 characters';
  if (isAdult === null) errors.isAdult = 'Choose Yes or No';
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // null until the user picks Yes or No.
  const [isAdult, setIsAdult] = useState(null);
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

    const errors = findErrors({ name, email, password, isAdult });
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      // The browser knows the user's time zone, for example "Asia/Kolkata".
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      // On success the route guard sees the new user and moves on to onboarding.
      await register({ name, email, password, timeZone, isAdult });
    } catch (error) {
      setSaving(false);
      if (error.fields) {
        showFieldErrors(error.fields);
        // A problem with a value that has no field on screen, such as the time zone.
        if (!FIELD_ORDER.some((id) => error.fields[id])) {
          setFormError(error.fields.timeZone || error.message);
        }
      } else {
        // The email is already registered, or the server is unreachable.
        setFormError(error.message);
      }
    }
  }

  const showHideButton = (
    <Button
      variant="secondary"
      aria-pressed={showPassword}
      aria-controls="password"
      onClick={() => setShowPassword(!showPassword)}
    >
      {showPassword ? 'Hide' : 'Show'}
    </Button>
  );

  return (
    <AuthLayout title="Create account">
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <FormField
          id="name"
          label="Name"
          type="text"
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={fieldErrors.name}
        />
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
          hint="8 to 72 characters."
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          trailing={showHideButton}
        />
        <RadioGroupField
          id="isAdult"
          legend="Are you 18 or older?"
          options={AGE_OPTIONS}
          value={isAdult}
          onChange={setIsAdult}
          error={fieldErrors.isAdult}
        />

        {formError && <Notice variant="danger">{formError}</Notice>}

        <Button type="submit" fullWidth loading={saving}>
          Create account
        </Button>
      </form>

      <p className={styles.muted}>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
