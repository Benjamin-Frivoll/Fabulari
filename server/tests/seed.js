const { ObjectId } = require('mongodb');
const bcrypt = require('bcrypt');
const { getDb } = require('../data/db');

async function seedUser({ email = 'user@test.com', password = 'pw', isSuperAdmin = false } = {}) {
    const hashed = await bcrypt.hash(password, 10);

    const doc = {
        email: email.toLowerCase(),
        username: '',
        password: hashed,
        isSuperAdmin,
        groups: [],
        isBanned: false,
        createdAt: new Date(),
        updatedAt: new Date()
    };

    const r = await getDb().collection('users').insertOne(doc);
    return { ...doc, _id: r.insertedId, id: r.insertedId.toString() };
}

async function seedGroup({ name = 'Test Group', adminId, memberIds = [] } = {}) {
    const admins = adminId ? [new ObjectId(adminId) ] : [];
    const members = [...new Set([adminId, ...memberIds].filter(Boolean))].map(id => new ObjectId(id));

    const doc = {
        name,
        description: '',
        ageLimit: 0,
        colourTheme: '#3366cc',
        channels: [],
        admins,
        members,
        bannedMembers: [],
        createdAt: new Date(),
        updatedAt: new Date()
    };

    const r = await getDb().collection('groups').insertOne(doc);
    return { ...doc, _id: r.insertedId, id: r.insertedId.toString() };
}

async function seedChannel({ name = 'general', groupId, memberIds = [] } = {}) {
    const doc = {
        name,
        groupId: new ObjectId(groupId),
        members: memberIds.map(id => new ObjectId(id)),
        createdAt: new Date(),
        updatedAt: new Date()
    };
    const r = await getDb().collection('channels').insertOne(doc);
    return { ...doc, _id: r.insertedId, id: r.insertedId.toString() };
}

module.exports = { seedUser, seedGroup, seedChannel };