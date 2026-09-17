const mongoose = require('mongoose');

const channelRequestSchema = new mongoose.Schema({
    channelName: { type: String, required: true },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    requestedBy: { type: mongoose.Schema.Typer.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reason: { type: String, default: '' }
}, { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true } 
});

module.exports = mongoose.model('ChannelRequest', channelRequestSchema);