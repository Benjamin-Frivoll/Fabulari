const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');

const router = express.Router();

// verifying the actor is a super-admin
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
        res.status(404).json({ error: 'Acting user not found' });
        return null;
    }

    if(!actor.isSuperAdmin) {
        res.status(403).json({ error: 'Super-Admin permission is required' });
        return null;
    }

    return actor;
}

// POST /api/group-deletion-requests
router.post('/group-deletion-requests', async (req, res) => {
    const { groupId, requestedBy, reason } = req.body;

    if(!groupId || !requestedBy) {
        return res.status(400).json({ error: 'GroupId and requestedBy are required' });
    }

    const gid = toObjectId(groupId);
    const requesterId = toObjectId(requestedBy);

    if(!gid || !requesterId) {
        return res.status(400).json({ error: 'Invalid groupId or requestedBy id' });
    }

    try {
        const groups = getDb().collection('groups');
        const deletionRequests = getDb().collection('groupdeletionrequests');

        const group = await groups.findOne({ _id: gid });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        // only group admins can request group deletion
        if(!group.admins.some(a => a.toString() === requestedBy)) {
            return res.status(403).json({ error: 'Only group admins can request their group to be deleted' });
        }

        // prevent duplicate pending deletion requests
        const existing = await deletionRequests.findOne({ groupId: gid, status: 'pending' });

        if(existing) {
            return res.status(409).json({ error: 'A pending deletion request for this group already exists' });
        }

        const newRequest = {
            groupId: gid,
            requestedBy: requesterId,
            status: 'pending',
            reason: reason || '',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await deletionRequests.insertOne(newRequest);
        newRequest._id = result.insertedId;

        res.status(201).json(toClient(newRequest));
    } catch(err) {
        console.error('Create group deletion request error: ', err);
        res.status(500).json({ error: 'Server error creating group deletion request' });
    }
});

// GET /api/group-deletion-requests?actor=<userId>&status=<optional>
router.get('/group-deletion-requests', async (req, res) => {
    const { actor, status } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const deletionRequests = getDb().collection('groupdeletionrequests');

        const actorUser = await users.findOne({ _id: actorId });

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        const filter = {};

        if(status) {
            filter.status = status;
        }

        // super-admin sees everything, group admin only sees requests they submitted
        if(!actorUser.isSuperAdmin) {
            filter.requestedBy = actorId;
        }

        const requests = await deletionRequests.find(filter).toArray();

        await attachRef(getDb(), requests, 'requestedBy', 'users', { email: 1, username: 1 });
        await attachRef(getDb(), requests, 'groupId', 'groups', { name: 1 });

        res.json(toClientList(requests));
    } catch(err) {
        console.error('Get group deletion requests error: ', err);
        res.status(500).json({ error: 'Server error fetching group deletion requests' });
    }
});

// PATCH /api/group-deletion-requests/:id/approve
router.patch('/group-deletion-requests/:id/approve', async (req, res) => {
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

        const deletionRequests = getDb().collection('groupdeletionrequests');
        const groups = getDb().collection('groups');
        const channels = getDb().collection('channels');
        const channelRequests = getDb().collection('channelrequests');
        const users = getDb().collection('users');
        const auditLog = getDb().collection('auditlogentries');

        const request = await deletionRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Group deletion request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const group = await groups.findOne({ _id: request.groupId });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        const groupName = group.name;
        const groupId = group._id;

        // 1. delete all channels in the group
        await channels.deleteMany({ groupId });

        // 2. delete pending channel requests for that group
        await channelRequests.deleteMany({ groupId, status: 'pending' });

        // 3. prune this group id from every user's groups array
        await users.updateMany({ groups: groupId }, { $pull: { groups: groupId } });

        // 4. delete the group itself - explicit filter (old code called deleteOne() with none)
        await groups.deleteOne({ _id: groupId });

        await deletionRequests.updateOne(
            { _id: requestId },
            { $set: { status: 'approved', updatedAt: new Date() } }
        );

        await auditLog.insertOne({
            type: 'group_deleted',
            actor: admin._id,
            target: groupId.toString(),
            details: `Approved deletion of group "${groupName}"`,
            timestamp: new Date()
        });

        request.status = 'approved';

        res.json({ request: toClient(request), deletedGroupId: groupId.toString() });
    } catch(err) {
        console.error('Approve group deletion request error: ', err);
        res.status(500).json({ error: 'Server error approving group deletion request' });
    }
});

// PATCH /api/group-deletion-requests/:id/reject
router.patch('/group-deletion-requests/:id/reject', async (req, res) => {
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

        const deletionRequests = getDb().collection('groupdeletionrequests');
        const auditLog = getDb().collection('auditlogentries');

        const request = await deletionRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'group deletion request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        await deletionRequests.updateOne(
            { _id: requestId },
            { $set: { status: 'rejected', updatedAt: new Date() } }
        );

        await auditLog.insertOne({
            type: 'group_deletion_request_rejected',
            actor: admin._id,
            target: request._id.toString(),
            details: `Rejected deletion request for group id ${request.groupId}`,
            timestamp: new Date()
        });

        request.status = 'rejected';

        res.json(toClient(request));
    } catch(err) {
        console.error('Reject group deletion request error: ', err);
        res.status(500).json({ error: 'Server error rejecting group deletion request' });
    }
});

module.exports = router;