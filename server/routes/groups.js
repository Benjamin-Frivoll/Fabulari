const express = require('express');
const { getDb } = require('../data/db');
const { toObjectId, toClient, toClientList } = require('../utils/dbHelpers');
const { requireGroupAdmin } = require('../utils/permissions');

const router = express.Router();

// GET /api/groups
router.get('/groups', async (req, res) => {
    try {
        const groups = await getDb().collection('groups').find({}).toArray();
        res.json(toClientList(groups));
    } catch(err) {
        console.error('Get groups error: ', err);
        res.status(500).json({ error: 'Server error fetching groups '});
    }
});

// GET /api/groups/:id
router.get('/groups/:id', async (req, res) => {
    const groupId = toObjectId(req.params.id);

    if(!groupId) {
        return res.status(400).json({ error: 'Invalid group id' });
    }

    try {
        const group = await getDb().collection('groups').findOne({ _id: groupId });

        if(!group) {
            return res.status(404).json({ error: 'Group not found' });
        }

        res.json(toClient(group));
    } catch(err) {
        console.error('Get group error: ', err);
        res.status(500).json({ error: 'Server error fetching group' });
    }
});

// POST /api/groups
router.post('/groups', async (req, res) => {
    const { name, description, ageLimit, colourTheme, createdBy, actor } = req.body;

    if(!name || !createdBy || !actor) {
        return res.status(400).json({ error: 'Group name, createdBy and actor are required' });
    }

    const actorId = toObjectId(actor);
    const creatorId = toObjectId(createdBy);

    if(!actorId || !creatorId) {
        return res.status(400).json({ error: 'Invalid actor or createdBy id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('groups');

        const admin = await users.findOne({ _id: actorId });

        if(!admin) {
            return res.status(404).json({ error: 'Actor user not found' });
        }

        if(!admin.isSuperAdmin) {
            return res.status(403).json({ error: 'Only super admins can create groups' });
        }

        const creator = await users.findOne({ _id: creatorId });

        if(!creator) {
            return res.status(404).json({ error: 'creating user not found' });
        }

        const newGroup = {
            name,
            description: description || '',
            ageLimit: ageLimit || 0,
            colourTheme: colourTheme || '#3366cc',
            channels: [],
            admins: [creatorId],
            members: [creatorId],
            bannedMembers: [],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await groups.insertOne(newGroup);
        newGroup._id = result.insertedId;

        await users.updateOne({ _id: creatorId }, { $push: { groups: newGroup._id } });

        res.status(201).json(toClient(newGroup));
    } catch(err) {
        console.error('Create group error: ', err);
        res.status(500).json({ error: 'Server error creating group' });
    }
});

// GET /api/groups/:id/members?actor=<adminId>
router.get('/groups/:id/members', async (req, res) => {
    const { actor } = req.query;

    try{
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const users = getDb().collection('users');
        const adminIds = group.admins.map(a => a.toString());

        const memberDocs = await users.find({ _id: { $in: group.members } }, { projection: { email: 1, username: 1 } }).toArray();
        const bannedDocs = await users.find({ _id: { $in: group.bannedMembers } }, { projection: { email: 1, username: 1 } }).toArray();

        const members = memberDocs.map(u => ({
            id: u._id.toString(),
            email: u.email,
            username: u.username,
            isAdmin: adminIds.includes(u._id.toString())
        }));

        const banned = bannedDocs.map(u => ({
            id: u._id.toString(),
            email: u.email,
            username: u.username
        }));

        res.json({ members, banned });
    } catch(err) {
        console.error('Get group members error: ', err);
        res.status(500).json({ error: 'Server error fetching group memebers' });
    }
});

// PATCH /api/groups/:id (updated settings)
router.patch('/groups/:id', async (req, res) => {
    const { actor, name, description, ageLimit, colourTheme } = req.body;

    try {
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const update = { updatedAt: new Date() };

        if(name !== undefined) {
            update.name = name;
        }

        if(description !== undefined) {
            update.description = description;
        }

        if(ageLimit !== undefined) {
            update.ageLimit = ageLimit;
        }

        if(colourTheme !== undefined) {
            update.colourTheme = colourTheme;
        }

        await getDb().collection('groups').updateOne({ _id: group._id }, { $set: update });

        res.json(toClient({ ...group, ...update }));
    } catch(err) {
        console.error('Update group error: ', err);
        res.json(500).json({ error: 'Server error updating group' });
    }
}); 

// POST /api/groups/:id/promote 
router.post('/groups/:id/promote', async (req, res) => {
    const { actor, userId } = req.body;

    try {
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const targetId = toObjectId(userId);

        if(!targetId) {
            return res.status(400).json({ error: 'Invalid user id' });
        }

        if(!group.members.some(m => m.toString() === userId)) {
            return res.status(400).json({ error: 'User is not a member of this group' });
        }

        await getDb().collection('groups').updateOne({ _id: group._id }, { $addToSet: { admins: targetId } });

        await getDb().collection('auditlogentries').insertOne({
            type: 'member_promoted',
            actor: toObjectId(actor),
            target: userId,
            details: `Promoted a member to to admin in group "${group.name}"`,
            timestamp: new Date()
        });

        res.json({ ok: true });
    } catch(err) {
        console.error('Promote member error: ', err);
        res.status(500).json({ error: 'Server error promoting member' });
    }
});

// POST /api/groups/:id/demote  
router.post('/groups/:id/demote', async (req, res) => {
    const { actor, userId } = req.body;

    try {
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const targetId = toObjectId(userId);

        if(!targetId) {
            return res.status(400).json({ error: 'Invalid user id' });
        }

        //cannot be demoted if user is last admin in group
        if(group.admins.length <= 1 && group.admins.some(a => a.toString() === userId)) {
            return res.status(400).json({ error: 'Cannot demote the last admin of the group' });
        }

        await getDb().collection('groups').updateOne({ _id: group._id }, {$pull: { admins: targetId } });

        await getDb().collection('auditlogentries').insertOne({
            type: 'member_demoted',
            actor: toObjectId(actor),
            target: userId,
            details: `Demoted an admin to member in group "${group.name}"`,
            timestamp: new Date()
        });

        res.json({ ok: true });
    } catch(err) {
        console.error('Demote member error: ', err);
        res.json(500).json({ error: 'Server error demoting member' });
    }
});

// POST /api/groups/:id/kick    
router.post('/groups/:id/kick', async (req, res) => {
    const { actor, userId } = req.body;

    try {
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const targetId = toObjectId(userId);

        if(!targetId) {
            return res.status(400).json({ error: 'Invalid user id' });
        }

        if(group.admins.length <= 1 && group.admins.some(a => a.toString() === userId)) {
            return res.status(400).json({ error: 'Cannot remove the last admin of the group' });
        }

        const groups = getDb().collection('groups');
        const channels = getDb().collection('channels');
        const users = getDb().collection('users');

        //remove from admin, group and channel arrays
        await groups.updateOne({ _id: group._id }, { $pull: { members: targetId, admins: targetId } });
        await channels.updateMany({ groupId: group._id }, { $pull: { members: targetId } });
        await users.updateOne({ _id: targetId }, { $pull: { groups: group._id } });

        await getDb().collection('auditlogentries').insertOne({
            type: 'member_kicked',
            actor: toObjectId(actor),
            target: userId,
            details: `Kicked a member from group "${group.name}"`,
            timestamp: new Date()
        });

        res.json({ ok: true });
    } catch(err) {
        console.error('Kick member error: ', err);
        res.status(500).json({ error: 'Server error kicking member' });
    }
});

// POST /api/groups/:id/ban     
router.post('/groups/:id/ban', async (req, res) => {
    const { actor, userId } = req.body;

    try {
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const targetId = toObjectId(userId);

        if(!targetId) {
            return res.status(400).json({ error: 'Invalid user id' });
        }

        if(group.admins.length <= 1 && group.admins.some(a => a.toString() === userId)) {
            return res.status(400).json({ error: 'Cannot ban the last admin of the group' });
        }

        const groups = getDb().collection('groups');
        const channels = getDb().collection('channels');
        const users = getDb().collection('users');

        await groups.updateOne({ _id: group._id }, { $pull: { members: targetId, admins: targetId }, $addToSet: { bannedMembers: targetId } });
        await channels.updateMany({ groupId: group._id }, { $pull: { members: targetId } });
        await users.updateOne({ _id: targetId }, { $pull: { groups: group._id } });

        await getDb().collection('auditlogentries').insertOne({
            type: 'member_banned',
            actor: toObjectId(actor),
            target: userId,
            details: `Banned a member from group "${group.name}"`,
            timestamp: new Date()
        });

        res.json({ ok: true });
    } catch(err) {
        console.error('Ban member error: ', err);
        res.status(500).json({ error: 'Server error banning member' });
    }
});

// POST /api/groups/:id/unban   
router.post('/groups/:id/unban', async (req, res) => {
    const { actor, userId } = req.body;

    try {
        const group = await requireGroupAdmin(actor, req.params.id, res);

        if(!group) {
            return;
        }

        const targetId = toObjectId(userId);

        if(!targetId) {
            return res.status(400).json({ error: 'Invalid user id' });
        }

        await getDb().collection('groups').updateOne({ _id: group._id }, { $pull: { bannedMembers: targetId } });

        await getDb().collection('auditlogentries').insertOne({
            type: 'member_unbanned',
            actor: toObjectId(actor),
            target: userId,
            details: `Unbanned a user from group "${group.name}"`,
            timestamp: new Date()
        });

        res.json({ ok: true });
    } catch(err) {
        console.error('Unban member error: ', err);
        res.status(500).json({ error: 'Server error unbanning member' });
    }
});

// GET /api/banned-users?actor=<userId>   collects all banned users
router.get('/banned-users', async (req, res) => {
    const { actor } = req.query;

    const actorId = toObjectId(actor);
    if(!actorId) {
        return res.status(400).json({ error: 'Invalid or missing actor id' });
    }

    try {
        const users = getDb().collection('users');
        const groups = getDb().collection('groups');

        const actorUser = await users.findOne({ _id: actorId });
        if(!actorUser) {
            return res.status(404).json({ error: 'Acting user not found' });
        }
        if(!actorUser.isSuperAdmin) {
            return res.status(403).json({ error: 'Super-Admin permission required' });
        }

        // map each banned user id to the group names they are banned from
        const groupsWithBans = await groups.find({ bannedMembers: { $exists: true, $ne: [] } }).toArray();

        const bannedMap = new Map();
        for(const g of groupsWithBans) {
            for(const uid of (g.bannedMembers || [])) {
                const key = uid.toString();
                if(!bannedMap.has(key)) {
                    bannedMap.set(key, []);
                }
                bannedMap.get(key).push(g.name);
            }
        }

        const ids = [...bannedMap.keys()].map(id => toObjectId(id)).filter(Boolean);
        const bannedDocs = await users.find({ _id: { $in: ids } }, { projection: { email: 1, username: 1 } }).toArray();

        const result = bannedDocs.map(u => ({
            id: u._id.toString(),
            email: u.email,
            username: u.username,
            groups: bannedMap.get(u._id.toString()) || []
        }));

        res.json(result);
    } catch(err) {
        console.error('Get banned users error: ', err);
        res.status(500).json({ error: 'Server error fetching banned users' });
    }
});

module.exports = router;