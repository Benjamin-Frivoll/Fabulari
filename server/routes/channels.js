const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList } = require('../utils/dbHelpers');

const router = express.Router();

// GET /api/channels?groupId=:id
router.get('/channels', async (req, res) => {
    const { groupId } = req.query;

    try {
        let filter = {};

        if(groupId) {
            const gid = toObjectId(groupId);

            if(!gid) {
                return res.status(400).json({ error: 'Invalid group id' });
            }

            filter = { groupId: gid };   // cast to ObjectId, or this never matches
        }

        const channels = await getDb().collection('channels').find(filter).toArray();
        res.json(toClientList(channels));
    } catch(err) {
        console.error('Get channels error: ', err);
        res.status(500).json({ error: 'Server error fetching channels '});
    }
});

// POST /api/channels
router.post('/channels', async (req, res) => {
    const { name, groupId, createdBy } = req.body;

    if(!name || !groupId || !createdBy) {
        return res.status(400).json({ error: 'Channel name, groupId and createdBy are required' });
    }

    const gid = toObjectId(groupId);
    const creatorId = toObjectId(createdBy);

    if(!gid || !creatorId) {
        return res.status(400).json({ error: 'Invalid groupId or createdBy id' });
    }

    try {
        const groups = getDb().collection('groups');
        const channels = getDb().collection('channels');

        const group = await groups.findOne({ _id: gid });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        // only group admins can create channels directly
        if(!group.admins.some(a => a.toString() === createdBy)) {
            return res.status(403).json({ error: 'Only group admins can create channels directly. Regular members should use /api/channel-requests instead.' });
        }

        const newChannel = {
            name,
            groupId: gid,
            members: [creatorId],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await channels.insertOne(newChannel);
        newChannel._id = result.insertedId;

        await groups.updateOne({ _id: gid }, { $push: { channels: newChannel._id } });

        res.status(201).json(toClient(newChannel));
    } catch(err) {
        console.error('Create channel error: ', err);
        res.status(500).json({ error: 'Server error creating channel' });
    }
});

module.exports = router;