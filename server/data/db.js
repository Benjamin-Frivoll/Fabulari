const { MongoClient } = require('mongodb');

const MONGO_URI = 'mongodb://127.0.0.1:27017/chatapp';
const client = new MongoClient(MONGO_URI);

let db = null;

async function connectDB() {
    try {
        await client.connect();
        db = client.db(); // 'chatapp', taken from the URI

        // Mongoose gave us `unique: true` on User.email for free.
        // With the native driver we build that index ourselves.
        await db.collection('users').createIndex({ email: 1 }, { unique: true });

        console.log('MongoDB connected (native driver)');
    } catch (err) {
        console.error('MongoDB connection error: ', err);
        process.exit(1);
    }
}

function getDb() {
    if (!db) {
        throw new Error('Database not connected yet - call connectDB() first');
    }
    return db;
}

module.exports = { connectDB, getDb };