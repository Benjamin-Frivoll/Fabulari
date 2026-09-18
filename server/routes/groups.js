const express = require('express');
const Group = require('../models/Group');
const User = require('../models/User');

const router = express.Router();

// GET /api/groups
router.get('/groups', async (req, res) => {
    try {
        const groups = await Group.find();
        res.json(groups);
    } catch(err) {
        console.error('Get groups error: ', err);
        res.status(500).json({ error: 'Server error fetching groups '});
    }
});

// GET /api/groups/:id
router.get('/groups/:id', async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        res.json(group);
    } catch(err) {
        console.error('Get group error: ', err);
        res.status(500).json({ error: 'Server error fething group' });
    }
});

// POST /api/groups
router.post('/groups', async (req, res) => {
    const { name, description, ageLimit, colourTheme, createdBy, actor } = req.body;

    if(!name || !createdBy || !actor) {
        return res.status(400).json({ error: 'Group name, createdBy and actor are required' });
    }

    try {
        const admin = await User.findById(actor);

        if(!admin) {
            return res.status(404).json({ error: 'Actor user not found' });
        }

        if(!admin.isSuperAdmin) {
            return res.status(403).json({ error: 'Only super admins can create groups' });
        }

        const creator = await User.findById(createdBy);

        if(!creator) {
            return res.status(404).json({ error: 'creating user not found' });
        }

        const newGroup = await Group.create({
            name,
            description: description || '',
            ageLimit: ageLimit || 0,
            colourTheme: colourTheme || '#3366cc',
            channels: [],
            admins: [createdBy],
            members: [createdBy],
            bannedMembers: []
        });

        creator.groups.push(newGroup._id);
        await creator.save();

        res.status(201).json(newGroup);
    } catch(err) {
        console.error('Create group error: ', err);
        res.status(500).json({ error: 'Server error creating group' });
    }
});

module.exports = router;