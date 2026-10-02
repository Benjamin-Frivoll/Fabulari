const { getDb } = require('../data/db');
const { toObjectId } = require('./dbHelpers');

// moved this function here so i did not have to re write it in three different files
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

module.exports = { requireGroupAdmin };