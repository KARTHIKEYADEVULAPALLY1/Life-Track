const app = require('./app');
const { loadEnv } = require('./config/env');
const { connectDb } = require('./config/db');
const hideCredentials = require('./utils/hideCredentials');

// Start-up order: check the configuration, connect to the database, then accept requests.
async function startServer() {
  const env = loadEnv();
  await connectDb(env.mongodbUri);

  app.listen(env.port, (error) => {
    if (error) {
      stopWithError(error);
      return;
    }
    console.log(`LifeTrack server listening on port ${env.port}`);
  });
}

// A database error can repeat the connection string, so credentials are hidden before logging.
function stopWithError(error) {
  console.error(`Server failed to start: ${hideCredentials(error.message)}`);
  process.exit(1);
}

startServer().catch(stopWithError);
