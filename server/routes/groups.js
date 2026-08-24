const express = require('express');
const crypto = require('crypto');
const { readData, writeData } = require('../data/storage');

const router = express.Router();

// GET api/groups
router.get('/groups', async (req, res) => {
    const groups = await readData('groups.json');
    res.json(groups);
});

// GET /api/groups/:id
router.get('/groups/:id', async (req, res) => {
    const groups = await readData('groups.json');
    const group = groups.find(g => g.id === req.params.id);

    if(!group) {
        return res.status(404).json({ error: 'Group not found' });
    }

    res.json(group);
});

// POST /api/groups
//i am creating groups directly for the phase 1 of the project
router.post('/groups', async (req, res) => {
    const { name, description, ageLimit, colourTheme, createdBy } = req.body;

    if(!name || !createdBy) {
        return res.status(400).json({ error: 'Group name and who created the group are required' });
    }

    const groups = await readData('groups.json');
    const users = await readData('users.json');

    const creator = users.find(u => u.id === createdBy);

    if(!creator) {
        return res.status(404).json({ error: 'Creating user not found'});
    }

    const newGroup = {
        id: crypto.randomUUID(), 
        name: name,
        description: description || '',
        ageLimit: ageLimit || 0,
        colourTheme: colourTheme || '#3366cc',
        channels: [],
        admins: [createdBy],
        members: [createdBy],
        bannedMembers: []
    };

    groups.push(newGroup);
    await writeData('groups.json', groups);

    creator.groups.push(newGroup.id);
    await writeData('users.json', users);

    res.status(201).json(newGroup);
});

module.exports = router;