const mongoose = require('mongoose');

async function connectDb(mongodbUri) {
  await mongoose.connect(mongodbUri);
}

async function disconnectDb() {
  await mongoose.disconnect();
}

module.exports = { connectDb, disconnectDb };
