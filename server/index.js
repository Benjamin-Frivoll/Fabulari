const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { connectDB, getDb } = require('./data/db');
const { toObjectId, toClient } = require('./utils/dbHelpers');
const authRoutes = require('./routes/auth');
const groupRoutes = require('./routes/groups');
const channelRoutes = require('./routes/channels');
const groupRequestRoutes = require('./routes/groupRequests');
const channelRequestRoutes = require('./routes/channelRequests');
const groupDeletionRequestRoutes = require('./routes/groupDeletionRequest');
const auditLogRoutes = require('./routes/auditLog');
const messageRoutes = require('./routes/messages');
const groupJoinRequestRoutes = require('./routes/groupJoinRequests');
const channelJoinRequestRoutes = require('./routes/channelJoinRequests');
const userReportRoutes = require('./routes/userReports');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*' },
    maxHttpBufferSize: 5e6   // allow larger payloads
});

app.use(cors());
app.use(express.json());

app.use('/api', authRoutes);
app.use('/api', groupRoutes);
app.use('/api', channelRoutes);
app.use('/api', groupRequestRoutes);
app.use('/api', channelRequestRoutes);
app.use('/api', groupDeletionRequestRoutes);
app.use('/api', auditLogRoutes);
app.use('/api', messageRoutes);
app.use('/api', groupJoinRequestRoutes);
app.use('/api', channelJoinRequestRoutes);
app.use('/api', userReportRoutes);

// Access rule shared by join-channel and send-message:
// a channel member, OR an admin of the channel's parent group.
async function userCanAccessChannel(channel, userId) {
    const isMember = channel.members.some(m => m.toString() === userId);

    if(isMember) {
        return true;
    }

    const group = await getDb().collection('groups').findOne({ _id: channel.groupId });

    return !!(group && group.admins.some(a => a.toString() === userId));
}

// emit the current list of users in a channel's room to everyone in it
async function emitRoomUsers(channelId) {
    if(!channelId) {
        return;
    }

    const sockets = await io.in(channelId).fetchSockets();
    const byId = new Map();

    for(const s of sockets) {
        if(s.data.userId) {
            byId.set(s.data.userId, { id: s.data.userId, email: s.data.email, username: s.data.username });
        }
    }

    // flag which of them are admins of the parent group
    let adminIds = [];
    const cid = toObjectId(channelId);

    if(cid) {
        const channel = await getDb().collection('channels').findOne({ _id: cid });
        if(channel) {
            const group = await getDb().collection('groups').findOne({ _id: channel.groupId });
            if(group) {
                adminIds = group.admins.map(a => a.toString());
            }
        }
    }

    const users = [...byId.values()].map(u => ({ ...u, isAdmin: adminIds.includes(u.id) }));
    io.to(channelId).emit('room-users', users);
}

// Socket auth middleware: runs once per connection, before any event handler,
// resolving identity from the handshake so there's no 'identify' race.
io.use(async (socket, next) => {
    try {
        const userId = socket.handshake.auth?.userId;
        const oid = toObjectId(userId);

        if(!oid) {
            return next(new Error('Invalid user id'));
        }

        const user = await getDb().collection('users').findOne({ _id: oid });

        if(!user) {
            return next(new Error('User not found'));
        }

        socket.data.userId = user._id.toString();
        socket.data.email = user.email;
        socket.data.username = user.username || '';
        socket.data.currentChannel = null;

        next();
    } catch(err) {
        console.error('Socket auth error: ', err);
        next(new Error('Server error during authentication'));
    }
});

io.on('connection', (socket) => {
    console.log('Socket connected: ', socket.id, 'as', socket.data.email);

    // join a channel's room
    socket.on('join-channel', async (channelId) => {
        try {
            const cid = toObjectId(channelId);

            if(!cid) {
                return socket.emit('error-message', 'Invalid channel id');
            }

            const channel = await getDb().collection('channels').findOne({ _id: cid });

            if(!channel) {
                return socket.emit('error-message', 'Channel not found');
            }

            if(!(await userCanAccessChannel(channel, socket.data.userId))) {
                return socket.emit('error-message', 'You are not a member of this channel');
            }

            const previousChannel = socket.data.currentChannel;

            if(previousChannel && previousChannel !== channelId) {
                socket.leave(previousChannel);
                socket.to(previousChannel).emit('presence', {
                    type: 'leave',
                    email: socket.data.email,
                    text: `${socket.data.email} left the chat`
                });
                await emitRoomUsers(previousChannel);
            }

            socket.join(channelId);
            socket.data.currentChannel = channelId;

            socket.to(channelId).emit('presence', {
                type: 'join',
                email: socket.data.email,
                text: `${socket.data.email} joined the chat`
            });

            await emitRoomUsers(channelId);
        } catch(err) {
            console.error('join-channel error: ', err);
            socket.emit('error-message', 'Server error joining channel');
        }
    });

    // send a message to a channel
    socket.on('send-message', async ({ channelId, content, imageData }) => {
        try {
            const cid = toObjectId(channelId);

            if(!cid) {
                return socket.emit('error-message', 'Invalid channel id');
            }

            const text = typeof content === 'string' ? content.trim() : '';
            const image = typeof imageData === 'string' ? imageData : '';

            // a message must have text, an image, or both
            if(!text && !image) {
                return socket.emit('error-message', 'Message cannot be empty');
            }

            const channel = await getDb().collection('channels').findOne({ _id: cid });

            if(!channel) {
                return socket.emit('error-message', 'Channel not found');
            }

            if(!(await userCanAccessChannel(channel, socket.data.userId))) {
                return socket.emit('error-message', 'You are not a member of this channel');
            }

            const message = {
                channelId: cid,
                author: toObjectId(socket.data.userId),
                content: text,
                imageData: image,
                createdAt: new Date(),
                updatedAt: new Date()
            };

            const result = await getDb().collection('messages').insertOne(message);
            message._id = result.insertedId;

            const payload = {
                id: message._id.toString(),
                _id: message._id.toString(),
                channelId: cid.toString(),
                content: text,
                imageData: image,
                createdAt: message.createdAt.toISOString(),
                author: {
                    id: socket.data.userId,
                    _id: socket.data.userId,
                    email: socket.data.email,
                    username: socket.data.username
                }
            };

            io.to(channelId).emit('new-message', payload);
        } catch(err) {
            console.error('send-message error: ', err);
            socket.emit('error-message', 'Server error sending message');
        }
    });

    // explicit leave
    socket.on('leave-channel', async (channelId) => {
        if(channelId) {
            socket.leave(channelId);
            socket.to(channelId).emit('presence', {
                type: 'leave',
                email: socket.data.email,
                text: `${socket.data.email} left the chat`
            });

            if(socket.data.currentChannel === channelId) {
                socket.data.currentChannel = null;
            }

            await emitRoomUsers(channelId);
        }
    });
    
    socket.on('disconnect', async () => {
        console.log('Socket disconnected: ', socket.id);

        const channelId = socket.data.currentChannel;

        if(channelId && socket.data.email) {
            socket.to(channelId).emit('presence', {
                type: 'leave',
                email: socket.data.email,
                text: `${socket.data.email} left the chat`
            });
            await emitRoomUsers(channelId);
        }
    });
});

const PORT = 3000;

if(require.main === module) {
    connectDB()
        .then(() => {
            server.listen(PORT, () => { console.log(`Server running at port ${PORT}`) });
        })
        .catch(err => {
            console.error('MongoDB connection error: ', err);
            process.exit(1);
        });
}

module.exports = { app, server };