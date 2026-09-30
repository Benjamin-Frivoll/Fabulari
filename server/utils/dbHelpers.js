const { ObjectId } = require('mongodb');

function toObjectId(id) {
    if(!id || !ObjectId.isValid(id)) {
        return null;
    }

    return new ObjectId(id);
}

function toClient(doc) {
    if(!doc) {
        return doc;
    }

    return { ...doc, id: doc._id.toString() };
}

function toClientList(docs) {
    return docs.map(toClient);
}

async function attachRef(db, docs, field, collectionName, projection) {
    const list = Array.isArray(docs) ? docs : [docs];
    const ids = [...new Set(
        list.map(d => d[field]).filter(Boolean).map(id => id.toString())
    )];

    if(ids.length === 0) {
        return docs;
    }

    const related = await db.collection(collectionName).find({ _id: { $in: ids.map(id => new ObjectId(id)) } }).project(projection).toArray();

    const byId = new Map(related.map(r => [r._id.toString(), toClient(r)]));

    list.forEach(d => {
        if(d[field]) {
            d[field] = byId.get(d[field].toString()) || null
        }
    });

    return docs
}

module.exports = { toObjectId, toClient, toClientList, attachRef };