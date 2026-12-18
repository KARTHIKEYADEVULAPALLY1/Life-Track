import { useState } from 'react';

import { completeOnboarding } from '../../api/users.js';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import styles from '../../components/AuthLayout/AuthLayout.module.css';
import Button from '../../components/Button/Button.jsx';
import CheckboxField from '../../components/FormField/CheckboxField.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';

const MEALS = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
];
const MEAL_IDS = MEALS.map((meal) => meal.id);

const PROFILES = [
  { id: 'student', label: 'Student', adds: 'Adds your timetable and attendance tracking.' },
  {
    id: 'medicine',
    label: 'Medicine',
    adds: 'Adds medicine reminders and prescription upload.',
    // Prescription reading is for adults only, so others are not promised it.
    addsWithoutUpload: 'Adds medicine reminders.',
  },
  {
    id: 'skinHair',
    label: 'Skin & Hair',
    adds: 'Adds a face wash habit and skincare and hair care reminders.',
  },
  { id: 'fitness', label: 'Fitness', adds: 'Adds water and walk habits and a gym reminder.' },
];

// "HH:mm" strings compare correctly as text.
function findMealTimeErrors(mealTimes) {
  const errors = {};
  for (const meal of MEALS) {
    if (!mealTimes[meal.id]) errors[meal.id] = 'Enter a time';
  }
  if (Object.keys(errors).length > 0) return errors;

  if (mealTimes.lunch <= mealTimes.breakfast) errors.lunch = 'Lunch must be after breakfast';
  if (mealTimes.dinner <= mealTimes.lunch) errors.dinner = 'Dinner must be after lunch';
  return errors;
}

// The server names these fields "mealTimes.breakfast" and so on.
function mealErrorsFromServer(fields) {
  const errors = {};
  for (const id of MEAL_IDS) {
    if (fields[`mealTimes.${id}`]) errors[id] = fields[`mealTimes.${id}`];
  }
  if (fields.mealTimes && Object.keys(errors).length === 0) errors.breakfast = fields.mealTimes;
  return errors;
}

export default function OnboardingPage() {
  const { user, setUser, retry } = useAuth();
  const [step, setStep] = useState(1);
  const [mealTimes, setMealTimes] = useState(user.mealTimes);
  const [profiles, setProfiles] = useState([]);
  const [mealErrors, setMealErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  function changeMealTime(id, value) {
    setMealTimes({ ...mealTimes, [id]: value });
  }

  function toggleProfile(id, isOn) {
    setProfiles(isOn ? [...profiles, id] : profiles.filter((profile) => profile !== id));
  }

  function handleNext(event) {
    event.preventDefault();
    const errors = findMealTimeErrors(mealTimes);
    setMealErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(MEAL_IDS, errors);
      return;
    }
    setStep(2);
  }

  async function handleFinish(event) {
    event.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      // Storing the updated user makes the route guard open the Today page.
      setUser(await completeOnboarding({ mealTimes, profiles }));
    } catch (error) {
      // 409: onboarding was already finished, for example in another tab. Reload the
      // user from the server, and the route guard opens the Today page.
      if (error.status === 409) {
        retry();
        return;
      }
      setSaving(false);
      const errors = error.fields ? mealErrorsFromServer(error.fields) : {};
      if (Object.keys(errors).length > 0) {
        // The server rejected a meal time: go back to the step that holds it.
        setMealErrors(errors);
        setStep(1);
      } else {
        // A problem with the profiles has no field of its own, so show its message here.
        setFormError(error.fields?.profiles || error.message);
      }
    }
  }

  if (step === 1) {
    return (
      <AuthLayout title="When do you eat?">
        <p className={styles.muted}>Step 1 of 2</p>
        <form className={styles.form} onSubmit={handleNext} noValidate>
          <p className={styles.muted}>
            Medicine times are suggested around your meals. You can change these in Settings.
          </p>
          {MEALS.map((meal) => (
            <FormField
              key={meal.id}
              id={meal.id}
              label={meal.label}
              type="time"
              value={mealTimes[meal.id]}
              onChange={(event) => changeMealTime(meal.id, event.target.value)}
              error={mealErrors[meal.id]}
            />
          ))}
          <Button type="submit" fullWidth>
            Next
          </Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="What do you want to track?">
      <p className={styles.muted}>Step 2 of 2</p>
      <form className={styles.form} onSubmit={handleFinish} noValidate>
        <fieldset className={styles.fieldset}>
          <legend className={`${styles.legend} ${styles.muted}`}>
            Choose any that fit. You can change these in Settings.
          </legend>
          {PROFILES.map((profile) => (
            <CheckboxField
              key={profile.id}
              id={`profile-${profile.id}`}
              label={profile.label}
              description={user.isAdult ? profile.adds : profile.addsWithoutUpload || profile.adds}
              checked={profiles.includes(profile.id)}
              onChange={(isOn) => toggleProfile(profile.id, isOn)}
              card
            />
          ))}
        </fieldset>

        {formError && (
          <Notice variant="danger">
            <p>{formError}</p>
            <p>Nothing you chose was lost. Press Finish to try again.</p>
          </Notice>
        )}

        <div className={styles.actions}>
          <Button type="submit" fullWidth loading={saving}>
            Finish
          </Button>
          <Button variant="quiet" fullWidth disabled={saving} onClick={() => setStep(1)}>
            Back
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
