// The user object every endpoint returns (docs/API.md section 2).
// Built field by field so nothing private, such as the password hash, can slip out.
function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    timeZone: user.timeZone,
    mealTimes: {
      breakfast: user.mealTimes.breakfast,
      lunch: user.mealTimes.lunch,
      dinner: user.mealTimes.dinner,
    },
    profiles: [...user.profiles],
    attendanceThreshold: user.attendanceThreshold,
    onboardingCompleted: user.onboardingCompleted,
    isAdult: user.isAdult,
  };
}

module.exports = { toPublicUser };
