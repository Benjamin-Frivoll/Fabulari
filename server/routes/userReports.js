const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList, attachRef } = require('../utils/dbHelpers');
const { requireGroupAdmin } = require('../utils/permissions');

const router = express.Router();

// POST /api/user-reports
// a group member asks an admin to ban or kick another member
router.post('/user-reports', async (req, res) => {
    const { groupId, reportedBy, targetUser, action, reason } = req.body;

    if(!groupId || !reportedBy || !targetUser || !action) {
        return res.status(400).json({ error: 'groupId, reportedBy, targetUser and action are required' });
    }

    if(action !== 'ban' && action !== 'kick') {
        return res.status(400).json({ error: 'action must be "ban" or "kick"' });
    }

    const gid = toObjectId(groupId);
    const reporterId = toObjectId(reportedBy);
    const targetId = toObjectId(targetUser);

    if(!gid || !reporterId || !targetId) {
        return res.status(400).json({ error: 'Invalid groupId, reportedBy or targetUser id' });
    }

    if(reporterId.toString() === targetId.toString()) {
        return res.status(400).json({ error: 'You cannot report yourself' });
    }

    try {
        const groups = getDb().collection('groups');
        const reports = getDb().collection('userreports');

        const group = await groups.findOne({ _id: gid });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        if(!group.members.some(m => m.toString() === reporterId.toString())) {
            return res.status(403).json({ error: 'Only group members can report users' });
        }

        if(!group.members.some(m => m.toString() === targetId.toString())) {
            return res.status(404).json({ error: 'The reported user is not a member of this group' });
        }

        const existing = await reports.findOne({ groupId: gid, targetUser: targetId, reportedBy: reporterId, status: 'pending' });

        if(existing) {
            return res.status(409).json({ error: 'You already have a pending report for this user' });
        }

        const newReport = {
            groupId: gid,
            reportedBy: reporterId,
            targetUser: targetId,
            action,
            status: 'pending',
            reason: reason || '',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await reports.insertOne(newReport);
        newReport._id = result.insertedId;

        res.status(201).json(toClient(newReport));
    } catch(err) {
        console.error('Create user report error: ', err);
        res.status(500).json({ error: 'Server error creating user report' });
    }
});

// GET /api/user-reports?actor=<userId>&groupId=<optional>&status=<optional>
router.get('/user-reports', async (req, res) => {
    const { actor, groupId, status } = req.query;

    const actorId = toObjectId(actor);

    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('groups');
        const reports = getDb().collection('userreports');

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
            if(gid) {
                filter.groupId = gid;
            }
        }

        // non super admins only see reports for groups they administer
        if(!actorUser.isSuperAdmin) {
            const adminGroups = await groups.find({ admins: actorId }, { projection: { _id: 1 } }).toArray();
            const adminGroupIds = adminGroups.map(g => g._id);

            if(filter.groupId) {
                if(!adminGroupIds.some(id => id.toString() === filter.groupId.toString())) {
                    return res.status(403).json({ error: 'Only group admins can view reports for this group' });
                }
            } else {
                filter.groupId = { $in: adminGroupIds };
            }
        }

        const found = await reports.find(filter).sort({ createdAt: -1 }).toArray();

        await attachRef(getDb(), found, 'reportedBy', 'users', { email: 1, username: 1 });
        await attachRef(getDb(), found, 'targetUser', 'users', { email: 1, username: 1 });
        await attachRef(getDb(), found, 'groupId', 'groups', { name: 1 });

        res.json(toClientList(found));
    } catch(err) {
        console.error('Get user reports error: ', err);
        res.status(500).json({ error: 'Server error fetching user reports' });
    }
});

// PATCH /api/user-reports/:id/approve  -> performs the ban or kick
router.patch('/user-reports/:id/approve', async (req, res) => {
    const { actor } = req.body;

    try {
        const reportId = toObjectId(req.params.id);

        if(!reportId) {
            return res.status(400).json({ error: 'Invalid report id' });
        }

        const reports = getDb().collection('userreports');
        const report = await reports.findOne({ _id: reportId });

        if(!report) {
            return res.status(404).json({ error: 'User report not found' });
        }

        if(report.status !== 'pending') {
            return res.status(409).json({ error: 'Report is not pending' });
        }

        const group = await requireGroupAdmin(actor, report.groupId, res);

        if(!group) {
            return;
        }

        const targetId = report.targetUser;

        if(group.admins.length <= 1 && group.admins.some(a => a.toString() === targetId.toString())) {
            return res.status(400).json({ error: 'Cannot remove the last admin of the group' });
        }

        const groups = getDb().collection('groups');
        const channels = getDb().collection('channels');
        const users = getDb().collection('users');
        const auditLog = getDb().collection('auditlogentries');

        if(report.action === 'ban') {
            await groups.updateOne({ _id: group._id }, { $pull: { members: targetId, admins: targetId }, $addToSet: { bannedMembers: targetId } });
        } else {
            await groups.updateOne({ _id: group._id }, { $pull: { members: targetId, admins: targetId } });
        }

        await channels.updateMany({ groupId: group._id }, { $pull: { members: targetId } });
        await users.updateOne({ _id: targetId }, { $pull: { groups: group._id } });

        await reports.updateOne({ _id: reportId }, { $set: { status: 'approved', updatedAt: new Date() } });

        await auditLog.insertOne({
            type: report.action === 'ban' ? 'report_ban_approved' : 'report_kick_approved',
            actor: toObjectId(actor),
            target: targetId.toString(),
            details: `Approved a member report and ${report.action === 'ban' ? 'banned' : 'kicked'} a user from group "${group.name}"`,
            timestamp: new Date()
        });

        report.status = 'approved';

        res.json(toClient(report));
    } catch(err) {
        console.error('Approve user report error: ', err);
        res.status(500).json({ error: 'Server error approving user report' });
    }
});

// PATCH /api/user-reports/:id/reject
router.patch('/user-reports/:id/reject', async (req, res) => {
    const { actor } = req.body;

    try {
        const reportId = toObjectId(req.params.id);

        if(!reportId) {
            return res.status(400).json({ error: 'Invalid report id' });
        }

        const reports = getDb().collection('userreports');
        const report = await reports.findOne({ _id: reportId });

        if(!report) {
            return res.status(404).json({ error: 'User report not found' });
        }

        if(report.status !== 'pending') {
            return res.status(409).json({ error: 'Report is not pending' });
        }

        const group = await requireGroupAdmin(actor, report.groupId, res);

        if(!group) {
            return;
        }

        await reports.updateOne({ _id: reportId }, { $set: { status: 'rejected', updatedAt: new Date() } });

        await getDb().collection('auditlogentries').insertOne({
            type: 'report_rejected',
            actor: toObjectId(actor),
            target: report._id.toString(),
            details: `Rejected a member report in group "${group.name}"`,
            timestamp: new Date()
        });

        report.status = 'rejected';

        res.json(toClient(report));
    } catch(err) {
        console.error('Reject user report error: ', err);
        res.status(500).json({ error: 'Server error rejecting user report' });
    }
});

module.exports = router;