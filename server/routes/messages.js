const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClientList, attachRef } = require('../utils/dbHelpers');

const router = express.Router();

// GET /api/messages?channelId=<id>&actor=<userId>&limit=<optional>
router.get('/messages', async (req, res) => {
    const { channelId, actor, limit } = req.query;

    const cid = toObjectId(channelId);
    const actorId = toObjectId(actor);

    if(!cid || !actorId) {
        return res.status(400).json({ error: 'Valid channelId and actor are required' });
    }

    try {
        const channels = getDb().collection('channels');
        const groups = getDb().collection('groups');
        const messages = getDb().collection('messages');

        const channel = await channels.findOne({ _id: cid });

        if(!channel) {
            return res.status(404).json({ error: 'Channel not found' });
        }

        const group = await groups.findOne({ _id: channel.groupId });

        if(!group) {
            return res.status(404).json({ error: 'Parent group not found' });
        }

        // same rule as the socket: channel member OR admin of the parent group
        const isMember = channel.members.some(m => m.toString() === actorId.toString());
        const isAdmin = group.admins.some(a => a.toString() === actorId.toString());

        if(!isMember && !isAdmin) {
            return res.status(403).json({ error: 'You do not have access to this channel' });
        }

        const parsedLimit = Math.min(parseInt(limit, 10) || 100, 500);

        const found = await messages.find({ channelId: cid }).sort({ createdAt: -1 }).limit(parsedLimit).toArray();

        await attachRef(getDb(), found, 'author', 'users', { email: 1, username: 1 });

        res.json(toClientList(found.reverse()));
    } catch(err) {
        console.error('Get messages error: ', err);
        res.status(500).json({ error: 'Server error fetching messages' });
    }
});

module.exports = router;