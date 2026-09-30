const mongoose = require('mongoose');
const { MongoClient } = require('mongodb');

const MONGO_URI = 'mongodb://127.0.0.1:27017/chatapp';
const client = new MongoClient(MONGO_URI);

let db = null;

async function connectDB() {
    try {
        await mongoose.connect(MONGO_URI);

        await client.connect();
        db = client.db();

        await db.collection('users').createIndex({ email: 1 }, { unique: true });

        console.log('MongoDB connected (mogoose + native driver, mid migration)');
    } catch (err) {
        console.error('MongoDB connection error: ', err);
        process.exit(1);
    }
}

function getDb() {
    if(!db) {
        throw new Error('Database not connected yet - cann connectDB() first');
    }
    return db;
}

module.exports = { connectDB, getDb };