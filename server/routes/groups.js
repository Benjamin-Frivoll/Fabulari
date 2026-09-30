const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList } = require('../utils/dbHelpers');

const router = express.Router();

// GET /api/groups
router.get('/groups', async (req, res) => {
    try {
        const groups = await getDb().collection('groups').find({}).toArray();
        res.json(toClientList(groups));
    } catch(err) {
        console.error('Get groups error: ', err);
        res.status(500).json({ error: 'Server error fetching groups '});
    }
});

// GET /api/groups/:id
router.get('/groups/:id', async (req, res) => {
    const groupId = toObjectId(req.params.id);

    if(!groupId) {
        return res.status(400).json({ error: 'Invalid group id' });
    }

    try {
        const group = await getDb().collection('groups').findOne({ _id: groupId });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        res.json(toClient(group));
    } catch(err) {
        console.error('Get group error: ', err);
        res.status(500).json({ error: 'Server error fetching group' });
    }
});

// POST /api/groups
router.post('/groups', async (req, res) => {
    const { name, description, ageLimit, colourTheme, createdBy, actor } = req.body;

    if(!name || !createdBy || !actor) {
        return res.status(400).json({ error: 'Group name, createdBy and actor are required' });
    }

    const actorId = toObjectId(actor);
    const creatorId = toObjectId(createdBy);

    if(!actorId || !creatorId) {
        return res.status(400).json({ error: 'Invalid actor or createdBy id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('groups');

        const admin = await users.findOne({ _id: actorId });

        if(!admin) {
            return res.status(404).json({ error: 'Actor user not found' });
        }

        if(!admin.isSuperAdmin) {
            return res.status(403).json({ error: 'Only super admins can create groups' });
        }

        const creator = await users.findOne({ _id: creatorId });

        if(!creator) {
            return res.status(404).json({ error: 'creating user not found' });
        }

        const newGroup = {
            name,
            description: description || '',
            ageLimit: ageLimit || 0,
            colourTheme: colourTheme || '#3366cc',
            channels: [],
            admins: [creatorId],
            members: [creatorId],
            bannedMembers: [],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await groups.insertOne(newGroup);
        newGroup._id = result.insertedId;

        await users.updateOne({ _id: creatorId }, { $push: { groups: newGroup._id } });

        res.status(201).json(toClient(newGroup));
    } catch(err) {
        console.error('Create group error: ', err);
        res.status(500).json({ error: 'Server error creating group' });
    }
});

module.exports = router;