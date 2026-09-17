const mongoose = require('mongoose');

const groupRequestSchema = new mongoose.Schema({
    groupName: { type: String, required: true },
    description: { type: String, default: '' },
    ageLimit: { type: Number, default: 0 },
    colourTheme: { type: String, default: '#3366cc' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reason: { type: String, default: '' },
    approvedGroupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null }
}, { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true } 
});

module.exports = mongoose.model('GroupRequest', groupRequestSchema);