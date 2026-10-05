const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');
const { requireGroupAdmin } = require('../utils/permissions');

const router = express.Router();

// POST /api/channel-join-requests
router.post('/channel-join-requests', async (req, res) => {
    const { channelId, requestedBy, reason } = req.body;

    if(!channelId || !requestedBy) {
        return res.status(409).json({ error: 'channelId and requested by are required' });
    }

    const cid = toObjectId(channelId);
    const requesterId = toObjectId(requestedBy);

    if(!cid || !requesterId) {
        return res.status(400).json({ error: 'invalid channel id or requestedBy id' });
    }

    try {
        const channels = getDb().collection('channels');
        const groups = getDb().collection('groups');
        const joinRequests = getDb().collection('channeljoinrequests');

        const channel = await channels.findOne({ _id: cid });

        if(!channel) {
            return res.status(404).json({ error: 'Channel not found' });
        }

        const group = await groups.findOne({ _id: channel.groupId });

        if(!group) {
            return res.status(404).json({ error: 'Parent group not found' });
        }

        // two tier gate, must be memeber of parent group
        if(!group.members.some(m => m.toString() === requestedBy)) {
            return res.status(403).json({ error: 'You must be a memeber of the group before joining its channel(s)' });
        }

        if(channel.members.some(m => m.toString() === requestedBy)) {
            return res.status(409).json({ error: 'You are already a memeber of this channel' });
        }

        const existing = await joinRequests.findOne({ channelId: cid, requestedBy: requesterId, status: 'pending' });

        if(existing) {
            return res.status(409).json({ error: 'You already have a pending request to join this channel' });
        }

        const newRequest = {
            channelId: cid,
            groupId: channel.groupId,   //denormalized for admin querys
            requestedBy: requesterId,
            status: 'pending',
            reason: reason || '',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await joinRequests.insertOne(newRequest);
        newRequest._id = result.insertedId;

        res.status(201).json(toClient(newRequest));
    } catch(err) {
        console.error('Create channel join request error: ', err);
        res.status(500).json({ error: 'Server error creating channel join request' });
    }
});

// GET /api/channel-join-requests?actor=<userId>&groupId=<optional>&status=<optional>
router.get('/channel-join-requests', async (req, res) => {
    const { actor, groupId, status } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('groups');
        const joinRequests = getDb().collection('channeljoinrequests');

        const actorUser = await users.findOne({ _id: actorId });

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        const filter = {};

        if(status) {
            filter.status = status;
        }

        if(groupId) {
            const gid = toObjectId(groupId);

            if(!gid) {
                return res.status(400).json({ error: 'Invalid group id' });
            }

            filter.groupId = gid;
        }

        if(!actorUser.isSuperAdmin) {
            const adminGroups = await groups.find({ admins: actorId }, { projection: { _id: 1 } }).toArray();
            const adminGroupIds = adminGroups.map(g => g._id);

            filter.$or = [
                { requestedBy: actorId },
                { groupId: { $in: adminGroupIds } }
            ];
        }

        const requests = await  joinRequests.find(filter).toArray();

        await attachRef(getDb(), requests, 'requestedBy', 'users', { email: 1, username: 1 });
        await attachRef(getDb(), requests, 'channelId', 'channels', { name: 1 });
        await attachRef(getDb(), requests, 'groupId', 'groups', { name: 1 });

        res.json(toClientList(requests));
    } catch(err) {
        console.error('Get channel join requests error: ', err);
        res.status(500).json({ error: 'Server error fetching channel join requests' });
    }
});

// PATCH /api/channel-join-requests/:id/approve
router.patch('/channel-join-requests/:id/approve', async (req, res) => {
    const { actor } = req.body;

    try {
        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const joinRequests = getDb().collection('channeljoinrequests');
        const channels = getDb().collection('channels');
        const auditLog = getDb().collection('auditlogentries');

        const request = await joinRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Channel join request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({error: 'Request is not pending' });
        }

        const group = await requireGroupAdmin(actor, request.groupId, res);

        if(!group) {
            return;
        }

        await channels.updateOne({ _id: request.channelId }, { $addToSet: { members: request.requestedBy } });

        await joinRequests.updateOne({ _id: requestId }, { $set: { status: 'approved', updatedAt: new Date() } });

        await auditLog.insertOne({
            type: 'channel_join_approved',
            actor: toObjectId(actor),
            target: request.channelId.toString(),
            details: `Approved channel join request in group "${group.name}"`,
            timestamp: new Date()
        });

        request.status = 'approved';

        res.json(toClient(request));
    } catch(err) {
        console.error('Approve channel join request error: ', err);
        res.status(500).json({ error: 'Server error approving channel join request' });
    }
});

// PATCH /api/channel-join-requests/:id/reject
router.patch('/channel-join-requests/:id/reject', async (req, res) => {
    const { actor } = req.body;

    try {
        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const joinRequests = getDb().collection('channeljoinrequests');
        const auditLog = getDb().collection('auditlogentries');

        const request = await joinRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Channel join request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not found' });
        }

        const group = await requireGroupAdmin(actor, request.groupId, res);

        if(!group) {
            return;
        }

        await joinRequests.updateOne({ _id: requestId }, { $set: { status: 'rejected', updatedAt: new Date() } });

        await auditLog.inserOne({
            type: 'channel_join_rejected',
            actor: toObjectId(actor),
            target: request._id.toString(),
            details: `Rejected channel join request in group "${group.name}"`,
            timestamp: new Date()
        });

        request.status = 'rejected';
        
        res.json(toClient(request));
    } catch(err) {
        console.error('Reject channel join request error: ', err);
        res.status(500).json({ error: 'Server error rejecting channel join request' });
    }
});

module.exports = router;