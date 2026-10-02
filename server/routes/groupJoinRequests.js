const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');
const { Timestamp } = require('mongodb');

const router = express.Router();

async function requireGroupAdmin(actorId, groupId, res) {
    if(!actorId) {
        res.status(400).json({ error: 'Actor id required' });
        return null;
    }

    const actorOid = toObjectId(actorId);
    const gid = toObjectId(groupId);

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

// POST /api/group-join-requests
router.post('/group-join-requests', async (req, res) => {
    const { groupId, requestedBy, reason } = req.body;

    if(!groupId || !requestedBy) {
        return res.status(400).json({ error: 'groupId and requested by are required' });
    }

    const gid = toObjectId(groupId);
    const requesterId = toObjectId(requestedBy);

    if(!gid || !requesterId) {
        return res.status(400).json({ error: 'Invalid groupId or requestedBy id' });
    }

    try {
        const groups = getDb().collection('groups');
        const joinRequest = getDb().collection('groupjoinrequests');

        const group = await groups.findOne({ _id: gid });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        if(group.members.some(m => m.toString() === requestedBy)) {
            return res.status(409).json({ error: 'you are already a member of this group' });
        }

        if(group.bannedMembers.some(b => b.toString() === requestedBy)) {
            return res.status(403).json({ error: 'You are banned from this group' });
        }

        const existing = await joinRequest.findOne({ groupId: gid, requestedBy: requesterId, status: 'pending' });

        if(existing) {
            return res.status(409).json({ error: 'You already have a pending request to join this group' });
        }

        const newRequest = {
            groupId: gid,
            requestedBy: requesterId,
            status: 'pending',
            reason: reason || '',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await joinRequest.insertOne(newRequest);
        newRequest._id = result.insertedId;

        res.status(201).json(toClient(newRequest));
    } catch(err) {
        console.error('Create group join request error: ', err);
        res.status(500).json({ error: 'Server error creating group join request' });
    }
});

// GET api/group-join-requests?actor=<userId>&status=<optional>
router.get('/group-join-requests', async (req, res) => {
    const { actor, status } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('grooups');
        const joinRequests = getDb().collection('groupjoinrequests');

        const actorUser = await users.findOne({ _id: actorId });

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        const filter = {};

        if(status) {
            filter.status = status;
        }

        if(!actorUser.isSuperAdmin) {
            const adminGroups = await groups.find({ admins: actorId }, { projection: { _id: 1 } } ).toArray();
            const adminGroupIds = adminGroups.map(g => g._id);

            filter.$or = [
                { requestedBy: actorId },
                { groupId: { $in: adminGroupIds } }
            ];
        }

        const requests = await joinRequests.find(filter).toArray();

        await attachRef(getDb(), requests, 'requestedBy', 'users', { email: 1, username: 1 });
        await attachRef(getDb(), requests, 'groupId', 'groups', { name: 1 });

        res.json(toClientList(requests));
    } catch(err) {
        console.error('Get group join requests error: ', err),
        res.status(500).json({ error: 'Server error fetching group requests' });
    }
});

// PATCH /api/group-join-requests/:id/approve
router.patch('/group-join-requests/:id/approve', async (req, res) => {
    const actor = req.body;

    try {
        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const joinRequests = getDb().collection('groupjoinrequests');
        const groups = getDb().collection('groups');
        const users = getDb().collection('users');
        const auditLog = getDb().collection('auditlogentries');

        const request = await joinRequests.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Group join request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const group = await requireGroupAdmin(actor, request.groupId, res);

        if(!group) {
            return;
        }

        //add user to group members and add group to users group
        await groups.updateOne({ _id: request.groupId }, { $addToSet: { members: request.requestedBy } });
        await users.updateOne({ _id: request.requestedBy }, { $addToSet: { groups: request.groupId }});

        await joinRequests.updateOne({ _id: requestId }, { $set: { status: 'approved', updatedAt: new Date() } });

        await auditLog.insertOne({
            type: 'group_join_approved',
            actor: toObjectId(actor),
            target: request.groupId.toString(),
            details: `Approved join request for group "${group.name}"`,
            timestamp: new Date()
        });

        request.status = 'approved';

        res.json(toClient(request));
    } catch(err) {
        console.error('Approve group join request error: ', err);
        res.status(500).json({ error: 'Server error approving group join request'});
    }
});

// PATCH /api/group-join-requests/:id/reject
router.patch('/group-join-requests/:id/reject', async (req, res) => {
    const actor = req.body;

    try {
        const requestId = toObjectId(req.params.id);

        if(!requestId) {
            return res.status(400).json({ error: 'Invalid request id' });
        }

        const joinRequest = getDb().collection('groupjoinrequests');
        const auditLog = getDb().collection('auditlogentries');

        const request = await joinRequest.findOne({ _id: requestId });

        if(!request) {
            return res.status(404).json({ error: 'Group join request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const group = await requireGroupAdmin(actor, request.groupId, res);

        if(!group) {
            return;
        }

        await joinRequest.updateOne({ _id: requestId }, { $set: { status: 'rejected', updatedAt: new Date() } });

        await auditLog.insertOne({
            type: 'group_join_rejected',
            actor: toObjectId(actor),
            target: request._id.toString(),
            details: `Rejected join request for group "${group.name}"`,
            timestamp: new Date()
        });

        request.status = 'rejected';

        res.json(toClient(request))
    } catch(err) {
        console.error('Reject group join request error: ', err);
        res.status(500).json({ error: 'Server error rejecting group join request' });
    }
});

module.exports = router;