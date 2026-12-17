// Some database errors repeat the whole connection string, which holds the password.
// This replaces the "user:password@" part of any URL in a text before it is logged.
// Example: "mongodb+srv://asha:secret@host/db" becomes "mongodb+srv://<hidden>@host/db".
function hideCredentials(text) {
  return String(text).replace(/\/\/[^@\s"]*@/g, '//<hidden>@');
}

module.exports = hideCredentials;
