const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');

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