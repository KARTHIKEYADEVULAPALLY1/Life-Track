const app = require('./app');
const { loadEnv } = require('./config/env');
const { connectDb } = require('./config/db');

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

function stopWithError(error) {
  console.error(`Server failed to start: ${error.message}`);
  process.exit(1);
}

startServer().catch(stopWithError);
