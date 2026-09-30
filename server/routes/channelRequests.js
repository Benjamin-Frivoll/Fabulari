const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');

const router = express.Router();

// check if actor is an admin of the given group
async function requireGroupAdmin(actorId, groupId, res) {
    if(!actorId) {
        res.status(400).json({ error: 'Actor id required' });
        return null;
    }

    const actorOid = toObjectId(actorId);
    const gid = toObjectId(groupId);   // works whether groupId is a string or already an ObjectId

    if(!actorOid || !gid) {
        res.status(400).json({ error: 'Invalid actor or group id' });
        return null;
    }

    const group = await getDb().collection('groups').findOne({ _id: gid });

    if(!group) {
        res.status(404).json({ error: 'Group not found' });
        return null;
    }

    if(!group.admins.some(a => a.toString() === actorOid.toString())) {
        res.status(403).json({ error: 'Only group admins can perform this action' });
        return null;
    }

    return group;
}

// POST /api/channel-requests
router.post('/channel-requests', async (req, res) => {
    const { channelName, groupId, requestedBy, reason } = req.body;

    if(!channelName || !groupId || !requestedBy) {
        return res.status(400).json({ error: 'Channel name, groupId and requestedBy are required' });
    }

    const gid = toObjectId(groupId);
    const requesterId = toObjectId(requestedBy);

    if(!gid || !requesterId) {
        return res.status(400).json({ error: 'Invalid groupId or requestedBy id' });
    }

    try {
        const groups = getDb().collection('groups');
        const channelRequests = getDb().collection('channelrequests');

        const group = await groups.findOne({ _id: gid });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        // verify requester is a member of the parent group
        if(!group.members.some(m => m.toString() === requestedBy)) {
            return res.status(403).json({ error: 'Only group members can request channels for that group' });
        }

        const newRequest = {
            channelName,
            groupId: gid,
            requestedBy: requesterId,
            status: 'pending',
            reason: reason || '',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await channelRequests.insertOne(newRequest);
        newRequest._id = result.insertedId;

        res.status(201).json(toClient(newRequest));
    } catch(err) {
        console.error('Create channel request error: ', err);
        res.status(500).json({ error: 'Server error creating channel request' });
    }
});

// GET /api/channel-requests?actor=<userId>&groupId=<optional>&status=<optional>
router.get('/channel-requests', async (req, res) => {
    const { actor, groupId, status } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('groups');
        const channelRequests = getDb().collection('channelrequests');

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

        // Super-admin sees everything, group-admins see requests for groups they
        // administer, regular users only see their own requests
        if(!actorUser.isSuperAdmin) {
            // NOTE: native driver takes projection inside an options object,
            // NOT as a positional string like Mongoose did
            const adminGroups = await groups.find({ admins: actorId }, { projection: { _id: 1 } }).toArray();
            const adminGroupIds = adminGroups.map(g => g._id);

            filter.$or = [
                { requestedBy: actorId },
                { groupId: { $in: adminGroupIds } }
            ];
        }

        const requests = await channelRequests.find(filter).toArray();

        await attachRef(getDb(), requests, 'requestedBy', 'users', { email: 1, username: 1 });
        await attachRef(getDb(), requests, 'groupId', 'groups', { name: 1 });

        res.json(toClientList(requests));
    } catch(err) {
        console.error('Get channel requests error: ', err);
        res.status(500).json({ error: 'Server error fetching channel requests' });
    }
});

// PATCH /api/channel-requests/:id/approve
router.patch('/channel-requests/:id/approve', async (req, res) => {
    const { actor } = req.body;

    try {
        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const channelRequests = getDb().collection('channelrequests');
        const channels = getDb().collection('channels');
        const groups = getDb().collection('groups');
        const auditLog = getDb().collection('auditlogentries');

        const request = await channelRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Channel request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const group = await requireGroupAdmin(actor, request.groupId, res);

        if(!group) {
            return;
        }

        const newChannel = {
            name: request.channelName,
            groupId: request.groupId,
            members: [request.requestedBy],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await channels.insertOne(newChannel);
        newChannel._id = result.insertedId;

        await groups.updateOne(
            { _id: request.groupId },
            { $push: { channels: newChannel._id } }
        );

        await channelRequests.updateOne(
            { _id: requestId },
            { $set: { status: 'approved', updatedAt: new Date() } }
        );

        await auditLog.insertOne({
            type: 'channel_request_approved',
            actor: toObjectId(actor),
            target: newChannel._id.toString(),
            details: `Approved channel request "${request.channelName}" in group "${group.name}"`,
            timestamp: new Date()
        });

        request.status = 'approved';

        res.json({ request: toClient(request), channel: toClient(newChannel) });
    } catch(err) {
        console.error('Approve channel request error: ', err);
        res.status(500).json({ error: 'Server error approving channel request' });
    }
});

// PATCH /api/channel-requests/:id/reject
router.patch('/channel-requests/:id/reject', async (req, res) => {
    const { actor } = req.body;

    try {
        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const channelRequests = getDb().collection('channelrequests');
        const auditLog = getDb().collection('auditlogentries');

        const request = await channelRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Channel request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const group = await requireGroupAdmin(actor, request.groupId, res);

        if(!group) {
            return;
        }

        await channelRequests.updateOne(
            { _id: requestId },
            { $set: { status: 'rejected', updatedAt: new Date() } }
        );

        await auditLog.insertOne({
            type: 'channel_request_rejected',
            actor: toObjectId(actor),
            target: request._id.toString(),
            details: `Rejected channel request "${request.channelName}" in group "${group.name}"`,
            timestamp: new Date()
        });

        request.status = 'rejected';

        res.json(toClient(request));
    } catch(err) {
        console.error('Reject channel request error: ', err);
        res.status(500).json({ error: 'Server error rejecting channel request' });
    }
});

module.exports = router;