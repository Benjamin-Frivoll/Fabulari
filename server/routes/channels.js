const express = require('express');
const Channel = require('../models/Channel');
const Group = require('../models/Group');

const router = express.Router();

// GET /api/channels?groupId=:id
router.get('/channels', async (req, res) => {
    const { groupId } = req.query;

    try {
        const filter = groupId ? { groupId } : {};
        const channels = await Channel.find(filter);

        res.json(channels);
    } catch(err) {
        console.error('Get channels error: ', err);
        res.status(500).json({ error: 'Server error fetching channels '});
    }
});

// POST /api/channels
router.post('/channels', async (req, res) => {
    const { name, groupId, createdBy } = req.body;

    if(!name || !groupId || !createdBy) {
        return res.status(400).json({ error: 'Channel name, groupId adn createdBy are required' });
    }

    try {
        const group = await Group.findById(groupId);

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        //verify the creator is a mamber of the parent group
        if(!group.admins.some(a => a.toString() === createdBy)) {
            return res.status(403).json({ error: 'Only group admins can create channels directly. Regular members should use /api/channel-requests instead.' });
        }

        const newChannel = await Channel.create({
            name,
            groupId,
            members: [createdBy]
        });

        group.channels.push(newChannel._id);
        await group.save();

        res.status(201).json(newChannel);
    } catch(err) {
        console.error('Create channel error: ', err);
        res.status(500).json({ error: 'Server error creating channel' });
    }
});

module.exports = router;

