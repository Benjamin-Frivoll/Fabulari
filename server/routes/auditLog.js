const express = require('express');
const AuditLogEntry = require('../models/AuditLogEntry');
const User = require('../models/User');

const router = express.Router();

// GET /api/audit-log?actor=<userId>&type=<optional>&limit=<optional>
router.get('/audit-log', async (req, res) => {
    const { actor, type, limit } = req.query;

    try {
        const actorUser = await User.findById(actor);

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

        const entries = await AuditLogEntry.find(filter).sort({ timestamp: -1 }).limit(parsedLimit).populate('actor', 'email username');

        res.json(entries);
    } catch(err) {
        console.error('Get audit log error: ', err);
        res.status(500).json({ error: 'Server error fetching audit log' });
    }
});

// GET /api/audit-log/types?actor=<userId>
// returns distinct types in the audit log dropdown after filtering
router.get('/audit-log/types', async (req, res) => {
    const { actor } = req.query;

    try {
        const actorUser = await User.findById(actor);

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        if(!actorUser.isSuperAdmin) {
            return res.status(403).json({ error: 'Super-Admin permission required' });
        }

        const types = await AuditLogEntry.distinct('type');
        res.json(types);
    } catch(err) {
        console.error('Get audit log types error: ', err);
        res.status(500).json({ error: 'Server error fetching audit log types' });
    }
});

module.exports = router;