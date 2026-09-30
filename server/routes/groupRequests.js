const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');

const router = express.Router();

// verify that user is in fact a Super Admin
async function requireSuperAdmin(actorId, res) {
    if(!actorId) {
        res.status(400).json({ error: 'Actor id required' });
        return null;
    }

    const oid = toObjectId(actorId);

    if(!oid) {
        res.status(400).json({ error: 'Invalid actor id' });
        return null;
    }

    const actor = await getDb().collection('users').findOne({ _id: oid });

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

    const requesterId = toObjectId(requestedBy);

    if(!requesterId) {
        return res.status(400).json({ error: 'Invalid requestedBy id' });
    }

    try {
        const users = getDb().collection('users');
        const groupRequests = getDb().collection('grouprequests');

        const requester = await users.findOne({ _id: requesterId });

        if(!requester) {
            return res.status(404).json({ error: 'Requesting user not found' });
        }

        const newRequest = {
            groupName,
            description: description || '',
            ageLimit: ageLimit || 0,
            colourTheme: colourTheme || '#3366cc',
            requestedBy: requesterId,
            status: 'pending',
            reason: reason || '',
            approvedGroupId: null,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await groupRequests.insertOne(newRequest);
        newRequest._id = result.insertedId;

        res.status(201).json(toClient(newRequest));
    } catch(err) {
        console.error('Create group request error: ', err);
        res.status(500).json({ error: 'Server error creating group request' });
    }
});

// GET /api/group-requests?actor=<userId>&status=<pending|approved|rejected>
router.get('/group-requests', async (req, res) => {
    const { actor, status } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const groupRequests = getDb().collection('grouprequests');

        const actorUser = await users.findOne({ _id: actorId });

        if(!actorUser) {
            return res.status(404).json({ error: 'Actor user not found' });
        }

        const filter = {};

        if(status) {
            filter.status = status;
        }

        // Super-admin sees all requests, users see their own
        if(!actorUser.isSuperAdmin) {
            filter.requestedBy = actorId;
        }

        const requests = await groupRequests.find(filter).toArray();

        // replaces Mongoose .populate('requestedBy', 'email username')
        await attachRef(getDb(), requests, 'requestedBy', 'users', { email: 1, username: 1 });

        res.json(toClientList(requests));
    } catch(err) {
        console.error('Get group requests error: ', err);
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

        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const groupRequests = getDb().collection('grouprequests');
        const groups = getDb().collection('groups');
        const users = getDb().collection('users');
        const auditLog = getDb().collection('auditlogentries');

        const request = await groupRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Group request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const newGroup = {
            name: request.groupName,
            description: request.description,
            ageLimit: request.ageLimit,
            colourTheme: request.colourTheme,
            channels: [],
            admins: [request.requestedBy],   // already an ObjectId in the stored request
            members: [request.requestedBy],
            bannedMembers: [],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await groups.insertOne(newGroup);
        newGroup._id = result.insertedId;

        await groupRequests.updateOne(
            { _id: requestId },
            { $set: { status: 'approved', approvedGroupId: newGroup._id, updatedAt: new Date() } }
        );

        await users.updateOne(
            { _id: request.requestedBy },
            { $push: { groups: newGroup._id } }
        );

        await auditLog.insertOne({
            type: 'group_request_approved',
            actor: admin._id,
            target: newGroup._id.toString(),
            details: `Approved group request "${request.groupName}"`,
            timestamp: new Date()
        });

        // reflect the change in the object we send back
        request.status = 'approved';
        request.approvedGroupId = newGroup._id;

        res.json({ request: toClient(request), group: toClient(newGroup) });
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

        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const groupRequests = getDb().collection('grouprequests');
        const auditLog = getDb().collection('auditlogentries');

        const request = await groupRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Group request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        await groupRequests.updateOne(
            { _id: requestId },
            { $set: { status: 'rejected', updatedAt: new Date() } }
        );

        await auditLog.insertOne({
            type: 'group_request_rejected',
            actor: admin._id,
            target: request._id.toString(),
            details: `Rejected group request "${request.groupName}"`,
            timestamp: new Date()
        });

        request.status = 'rejected';

        res.json(toClient(request));
    } catch(err) {
        console.error('Reject group request error: ', err);
        res.status(500).json({ error: 'Server error rejecting group request' });
    }
});

module.exports = router;