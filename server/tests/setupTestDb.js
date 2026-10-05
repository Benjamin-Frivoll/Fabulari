const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, getDb, closeDB } = require('../data/db');

let mongod;

// spin up a throwaway in-mem mongoDb
async function startTestDb() {
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());
}

async function stopTestDb() {
    await closeDB();

    if(mongod) {
        await mongod.stop();
    }
}

// wipe every collection between runs
async function clearDb() {
    const db = getDb();
    const cols = await db.collections();

    for(const c of cols) {
        await c.deleteMany({});
    }
}

module.exports = { startTestDb, stopTestDb, clearDb };