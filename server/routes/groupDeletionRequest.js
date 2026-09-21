const express = require('express');
const GroupDeletionRequest = require('../models/GroupDeletionRequest');
const Channel = require('../models/Channel');
const Group = require('../models/Group');
const User = require('../models/User');
const AuditLogEntry = require('../models/AuditLogEntry');
const ChannelRequest = require('../models/ChannelRequest');

const router = express.Router();

//verifying the actor is a super-admin
async function requireSuperAdmin(actorId, res) {
    if(!actorId) {
        res.status(400).json({ error: 'Actor id required' });
        return null;
    }

    const actor = await User.findById(actorId);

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

    try {
        const group = await Group.findById(groupId);

        if(!group) {
            res.status(404).json({ error: 'Group not found' });
        }

        //only group admin can request group deletion
        if(!group.admins.some(a => a.toString() === requestedBy)) {
            return res.status(403).json({ error: 'Only group admins can request their group to be deleted' });
        }

        //prevent duplicate deletion requests from happening
        const existing = await GroupDeletionRequest.findOne({ groupId, status: 'pending' });

        if(existing) {
            return res.status(409).json({ error: 'A pending deletion request for this group already exists' });
        }

        const newRequest = await GroupDeletionRequest.create({
            groupId,
            requestedBy,
            reason: reason || '',
            status: 'pending'
        });

        res.status(201).json(newRequest);
    } catch(err) {
        console.error('Create group deletion request error: ', err);
        res.status(500).json({ error: 'Server error creating group deletion request' });
    }
});

// GET /api/group-deletion-requests?actor=<userId>&status=<optional>
router.get('/group-deletion-requests', async (req, res) => {
    const { actor, status } = req.query;

    try {
        const actorUser = await User.findById(actor);

        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }

        const filter = {};

        if(status) {
            filter.status = status;
        }

        //super-admin sees everything, group admin only sees requests they have submitted
        if(!actorUser.isSuperAdmin) {
            filter.requestedBy = actor;
        }

        const requests = await GroupDeletionRequest.find(filter).populate('requestedBy', 'email username').populate('groupId', 'name');

        res.json(requests);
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

        const request = await GroupDeletionRequest.findById(req.params.id);

        if(!request) {
            res.status(404).json({ error: 'Group deletion request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        const group = await Group.findById(request.groupId);

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        const groupName = group.name;
        const groupId = group._id;

        //Delete all channels in the group
        await Channel.deleteMany({ groupId });

        //Delete pending channel request for that group
        await ChannelRequest.deleteMany({ groupId, status: 'pending' });

        //Prune current group id from every users group(s) array
        await User.updateMany({ groups: groupId }, { $pull: { groups: groupId } });

        //Delete group itself
        await Group.deleteOne();

        request.status = 'approved';
        await request.save();

        await AuditLogEntry.create({
            type: 'group_deleted',
            actor: admin._id,
            target: groupId.toString(),
            details: `Approved deletion of group "${groupName}"`
        });

        res.json({ request, deletedGroupId: groupId });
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

        const request = await GroupDeletionRequest.findById(req.params.id);

        if(!request) {
            return res.status(404).json({ error: 'group deletion request not found' });
        }

        if(request.status !== 'pending') {
            return res.status(409).json({ error: 'Request is not pending' });
        }

        request.status = 'rejected';
        await request.save();

        await AuditLogEntry.create({
            type: 'group_deletion_request_rejected',
            actor: admin._id,
            target: request._id.toString(),
            details: `Rejected deletion request for group id ${request.groupId}`
        });

        res.json(request);
    } catch(err) {
        console.error('Reject group deletion request error: ', err);
        res.status(500).json({ error: 'Server error rejecting group deletion request' });
    }
});

module.exports = router;