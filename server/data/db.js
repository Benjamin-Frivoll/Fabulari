const { MongoClient } = require('mongodb');

const DEFAULT_URI = 'mongodb://127.0.0.1:27017/chatapp';

let client = null;
let db = null;

//uri is overridable so test can point to in mem mongo instead of the real one
async function connectDB(uri = process.env.MONGO_URI || DEFAULT_URI) {
    client = new MongoClient(uri);
    await client.connect();
    db = client.db();

    //build unique email index
    await db.collection('users').createIndex({ email: 1 }, { unique: true });

    console.log('MongoDB connected (native driver)');
    return db;
}

function getDb() {
    if (!db) {
        throw new Error('Database not connected yet - call connectDB() first');
    }

    return db;
}

async function closeDB() {
    if(client) {
        await client.close();
        client = null;
        db = null;
    }
}

module.exports = { connectDB, getDb, closeDB };