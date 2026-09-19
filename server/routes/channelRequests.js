const express = require('express');
const ChannelRequest = require('../models/ChannelRequest');
const Channel = require('../models/Channel');
const Group = require('../models/Group');
const User = require('../models/User');
const AuditLogEntry = require('../models/AuditLogEntry');

const router = express.Router();

// check if actor is an admin of given group
async function requireGroupAdmin(actorId, groupId, res) {
    if(!actorId) {
        res.status(400).json({ error: 'Actor id required' });
        return null;
    }

    const group = await Group.findById(groupId);

    if(!group) {
        res.status(404).json({ error: 'Group not found' });
        return null;
    }

    if(!group.admins.some(a => a.toString() === actorId )) {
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

    try {
        const group = await Group.findById(groupId);

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        //verify requester is a member of correct parent group
        if(!group.members.some(m => m.toString() === requestedBy )) {
            return res.status(403).json({ error: 'Only group members can request channels for that group' });
        }

        const newRequest = await ChannelRequest.create({
            channelName,
            groupId,
            requestedBy,
            reason: reason || '',
            status: 'pending'
        });

        res.status(201).json(newRequest);
    } catch(err) {
        console.error('Create channel request error: ', err);
        res.status(500).json({ error: 'Server error creating channel request' });
    }
});

// GET /api/channel-requests?actor=<userId>&groupId=<Optional>&status=<Optional>
router.get('/channel-requests', async (req, res) => {
    const { actor, groupId, status } = req.query;

    try {
        const actorUser = await User.findById(actor);

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        const filter = {};

        if(status) {
            filter.status = status;
        }

        if(groupId) {
            filter.groupId = groupId;
        }

        //Super-admin sees everything, Group-admin sees request for groups they administer
        //regular users only see their own requests
        if(!actorUser.isSuperAdmin) {
            const adminGroups = await Group.find({ admins: actor }, '_id');
            const adminGroupIds = adminGroups.map(g => g._id);

            filter.$or = [
                { requestedBy: actor },
                { groupId: { $in: adminGroupIds }}
            ];
        }

        const requests = await ChannelRequest.find(filter).populate('requestedBy', 'email username').populate('groupId', 'name');

        res.json(requests);
    }catch(err) {
        console.error('Get channel requests error: ', err);
        res.status(500).json({ error: 'Server error fetching channel requests' });
    }
});

// PATCH /api/channel-requests/:id/approve
router.patch('/channel-requests/:id/approve', async (req, res) => {
    const { actor } = req.body;

    try {
        const request = await ChannelRequest.findById(req.params.id);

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

        const newChannel = await Channel.create({
            name: request.channelName,
            groupId: request.groupId,
            members: [request.requestedBy]
        });

        group.channels.push(newChannel._id);
        await group.save();

        request.status = 'approved';
        await request.save();

        await AuditLogEntry.create({
            type: 'channel_request_approved',
            actor,
            target: newChannel._id.toString(),
            details: `Approved channel request "${request.channelName}" in group "${group.name}"`
        });

        res.json({ request, channel: newChannel });
    } catch(err) {
        console.error('Approve channel request error: ', err);
        res.status(500).json({ error: 'Server error approving channel request' });
    }
});

// PATCH /api/channel-requests/:id/reject
router.patch('/channel-requests/:id/reject', async (req, res) => {
    const { actor } = req.body;

    try {
        const request = await ChannelRequest.findById(req.params.id);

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

        request.status = 'rejected';

        await request.save();

        await AuditLogEntry.create({
            type: 'channel_request_rejected',
            actor,
            target: request._id.toString(),
            details: `Rejected channel request "${request.channelName}" in group "${group.name}"`
        });

        res.json(request);
    } catch(err) {
        console.error('Reject channel request error: ', err);
        res.status(500).json({ error: 'Server error rejectign channel request' });
    }
});

module.exports = router;