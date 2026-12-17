// Moves keyboard focus to the first field that has an error, so the user lands
// where the fix is needed (DESIGN.md section 7).
// fieldIds: the form's input ids in the order they appear on screen.
// errors: field id -> message.
export function focusFirstInvalidField(fieldIds, errors) {
  const firstInvalidId = fieldIds.find((id) => errors[id]);
  if (firstInvalidId) {
    document.getElementById(firstInvalidId)?.focus();
  }
}
