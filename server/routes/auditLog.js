const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClientList, attachRef } = require('../utils/dbHelpers');

const router = express.Router();

// GET /api/audit-log?actor=<userId>&type=<optional>&limit=<optional>
router.get('/audit-log', async (req, res) => {
    const { actor, type, limit } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const auditLog = getDb().collection('auditlogentries');

        const actorUser = await users.findOne({ _id: actorId });

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        if(!actorUser.isSuperAdmin) {
            return res.status(403).json({ error: 'Super-Admin permission required' });
        }

        const filter = {};

        if(type) {
            filter.type = type;
        }

        const parsedLimit = Math.min(parseInt(limit, 10) || 100, 500);

        const entries = await auditLog.find(filter).sort({ timestamp: -1 }).limit(parsedLimit).toArray();

        await attachRef(getDb(), entries, 'actor', 'users', { email: 1, username: 1 });

        res.json(toClientList(entries));
    } catch(err) {
        console.error('Get audit log error: ', err);
        res.status(500).json({ error: 'Server error fetching audit log' });
    }
});

// GET /api/audit-log/types?actor=<userId>
// returns the distinct types for the audit log filter dropdown
router.get('/audit-log/types', async (req, res) => {
    const { actor } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const auditLog = getDb().collection('auditlogentries');

        const actorUser = await users.findOne({ _id: actorId });

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        if(!actorUser.isSuperAdmin) {
            return res.status(403).json({ error: 'Super-Admin permission required' });
        }

        const types = await auditLog.distinct('type');

        res.json(types);
    } catch(err) {
        console.error('Get audit log types error: ', err);
        res.status(500).json({ error: 'Server error fetching audit log types' });
    }
});

module.exports = router;