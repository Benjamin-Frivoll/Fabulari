const express = require('express');
const crypto = require('crypto');
const { readData, writeData } = require('../data/storage');

const router = express.Router();

// GET /api/channels?groupId=:id
router.get('/channels', async (req, res) => {
    const { groupId } = req.query;
    const channels = await readData('channels.json');

    const filtered = groupId ? channels.filter(c => c.groupId === groupId) : channels;

    res.json(filtered);
});

// POST /api/channels
//creating directly here as well for phase 1
router.post('/channels', async (req, res) => {
    const { name, groupId } = req.body;

    if(!name || !groupId) {
        return res.status(400).json({ error: 'Channel name and groupId are required' });
    }

    const channels = await readData('channels.json');
    const groups = await readData('groups.json');

    const group = groups.find(g => g.id === groupId);

    if(!group) {
        return res.status(404).json({ error: 'Group not found' });
    }

    const newChannel = {
        id: crypto.randomUUID(), 
        name: name,
        groupId: groupId,
        members: [...group.members]
    }

    channels.push(newChannel);
    await writeData('channels.json', channels);

    group.channels.push(newChannel.id);
    await writeData('groups.json', groups);

    res.status(201).json(newChannel);
});

module.exports = router;

