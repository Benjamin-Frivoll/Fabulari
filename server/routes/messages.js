const express = require('express');
const Message = require('../models/Message');
const Channel = require('../models/Channel');
const Group = require('../models/Group');

const router = express.Router();

// GET /api/messages?channelId=<id>&actor=<userId>&limit=<optional>
router.get('/messages', async (req, res) => {
    const { channelId, actor, limit } = req.query;

    if(!channelId || !actor) {
        return res.status(400).json({ error: 'channelId and actor are required' });
    }

    try {
        const channel = await Channel.findById(channelId);
        
        if(!channel) {
            return res.status(404).json({ error: 'channel not found' });
        }

        const group = await Group.findById(channel.groupId);

        if(!group) {
            return res.status(404).json({ error: 'Parent group not found' });
        }

        // caller must be a member of the parent group
        if(!group.members.some(m => m.toString() === actor)) {
            return res.status(403).json({ error: 'Only group members can view this channel' });
        }

        const parsedLimit = Math.min(parseInt(limit, 10) || 100, 500);

        const messages = await Message.find({ channelId }).sort({ createdAt: -1 }).limit(parsedLimit).populate('author', 'email username');

        //returning in oldest first order
        res.json(messages.reverse())
    } catch(err) {
        console.error('Get messages error: ', err);
        res.status(500).json({ error: 'Server error fetching messages' });
    }
});

module.exports = router;