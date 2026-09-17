const express = require('express');
const GroupRequest = require('../models/GroupRequest');
const Group = require('../models/Group');
const User = require('../models/User');
const AuditLogEntry = require('../models/AuditLogEntry');

const router = express.Router();

//verify that user is infact a Super Admin
async function requireSuperAdmin(actorId, res) {
    if(!actorId) {
        res.status(400).json({ error: 'Actor id required' });
        return null;
    }

    const actor = await User.findById(actorId);

    if(!actor) {
        res.status(404).json({ error: 'Actor user not found' });
        return null;
    }

    if(!actor.isSuperAdmin) {
        res.status(403).json({ error: 'Super-Admin permission required' });
        return null;
    }

    return actor;
}

// POST /api/group-requests
router.post('/group-requests', async (req, res) => {
    const { groupName, description, ageLimit, colourTheme, requestedBy, reason } = req.body;

    if(!groupName || !requestedBy) {
        return res.status(400).json({ error: 'Group name and requested by are required' });
    }

    try {
        const requester = await User.findById(requestedBy);

        if(!requester) {
            return res.status(404).json({ error: 'Requesting user not found' });
        }

        const newRequest = await GroupRequest.create({
            groupName,
            description: description || '',
            ageLimit: ageLimit || 0,
            colourTheme: colourTheme || '#3366cc',
            requestedBy,
            reason: reason || '',
            status: 'pending'
        });

        res.status(201).json(newRequest);
    } catch(err) {
        console.error('Create group request error: ', err);
        res.status(500).json({ error: 'Server error creating group request' });
    }
});

// GET api/group-requests?actor=<userId>&status=<pending|approved|rejected>
router.get('/group-requests', async (req,res) => {
    const { actor, status } = req.query;

    try {
        const actorUser = await User.findById(actor);

        if(!actorUser) {
            return res.status(404).json({ error: 'Actor user not found' });
        }

        const filter = [];

        if(status) {
            filter.status = status;
        }

        //Super-admin sees all requests, users see their own
        if(!actorUser.isSuperAdmin) {
            filter.requestedBy = actor;
        }

        const requests = await GroupRequest.find(filter).populate('requestedBy', 'email username');
        res.json(requests);
    } catch(err) {
        console.error('Get group requests error: ', error);
        res.status(500).json({ error: 'Server error fetching group requests' });
    }
});

// PATCH /api/group-requests/:id/approve
router.patch('/group-requests/:id/approve', async (req, res) => {
    const { actor } = req.body;

    try {
        const admin = await requireSuperAdmin(actor, res);

        if(!admin) {
            return;
        }

        const request = await GroupRequest.findById(req.params.id);

        if(!request) {
            return res.status(404).json({ error: 'Group request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const newGroup = await Group.create({
            name: request.groupName,
            description: request.description,
            ageLimit: request.ageLimit,
            colourTheme: request.colourTheme,
            channels: [],
            admins: [request.requestedBy],
            members: [request.requestedBy],
            bannedMembers: []
        });

        request.status = 'approved';
        request.approvedGroupId = newGroup._id;
        
        await request.save();
        
        const requester = await User.findById(request.requestedBy);

        if(requester) {
            requester.groups.push(newGroup._id);
            await requester.save();
        }

        await AuditLogEntry.create({
            type: 'group_request_approved',
            actor: admin._id,
            target: newGroup._id.toString(),
            details: `Approved group request "${request.groupName}"`
        });

        res.json({ request, group: newGroup });
    } catch(err) {
        console.error('Approve group request error: ', err);
        res.status(500).json({ error: 'Server error approving group request' });
    }
});

// PATCH /api/group-requests/:id/reject
router.patch('/group-requests/:id/reject', async (req, res) => {
    const { actor } = req.body;

    try {
        const admin = await requireSuperAdmin(actor, res);

        if(!admin) {
            return;
        }

        const request = await GroupRequest.findById(req.params.id);

        if(!request) {
            return res.status(404).json({ error: 'Group request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        request.status = 'rejected';

        await request.save();

        await AuditLogEntry.create({
            type: 'group_request_rejected',
            actor: admin._id,
            target: request._id.toString(),
            details: `Rejected group request "${request.groupName}"`
        });

        res.json(request);
    } catch(err) {
        console.error('Reject group request error: ', err);
        res.status(500).json({ error: 'Server error rejecting group request' });
    }
});

module.exports = router;