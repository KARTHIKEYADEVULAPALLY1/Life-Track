const os = require('node:os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// A real MongoDB that lives in memory for one test file and is thrown away afterwards.
// Tests never touch the development or production database.
let mongoServer;

async function connectTestDb() {
  mongoServer = await MongoMemoryServer.create();
  // The MongoDB driver in Mongoose 9 loads the "os" module with a dynamic import(), which
  // Jest does not support. Handing it the module avoids that import. The server needs no such option.
  await mongoose.connect(mongoServer.getUri(), { runtimeAdapters: { os } });

  // Wait until every model's indexes exist, so unique rules apply from the first test.
  const models = Object.values(mongoose.models);
  await Promise.all(models.map((model) => model.init()));
}

// Empties every collection so each test starts from nothing.
async function clearTestDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

async function disconnectTestDb() {
  await mongoose.disconnect();
  await mongoServer.stop();
}

module.exports = { connectTestDb, clearTestDb, disconnectTestDb };
