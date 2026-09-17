const mongoose = require('mongoose');

const auditLogEntrySchema = mongoose.Schema({
    type: { type: String, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    target: { type: String, default: '' },
    details: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

module.exports = mongoose.model('AuditLogEntry', auditLogEntrySchema);