const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { connectDB, getDb } = require('./data/db');
const { toObjectId, toClient } = require('./utils/dbHelpers')
const authRoutes = require('./routes/auth');
const groupRoutes = require('./routes/groups');
const channelRoutes = require('./routes/channels');
const groupRequestRoutes = require('./routes/groupRequests');
const channelRequestRoutes = require('./routes/channelRequests');
const groupDeletionRequestRoutes = require('./routes/groupDeletionRequest');
const auditLogRoutes = require('./routes/auditLog');
const messageRoutes = require('./routes/messages');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*' }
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

io.on('connection', (socket) => {
    console.log('Socket connected: ', socket.id);

    socket.data.userId = null;
    socket.data.email = null;
    socket.data.username = null;
    socket.data.currentChannel = null;

    // client emits this after connecting
    socket.on('identify', async (userId) => {
        try {
            const oid = toObjectId(userId);

            if(!oid) {
                return socket.emit('error-message', 'Invalid user id');
            }

            const user = await getDb().collection('users').findOne({ _id: oid });

            if(!user) {
                return socket.emit('error-message', 'User not found');
            }

            socket.data.userId = user._id.toString();
            socket.data.email = user.email;
            socket.data.username = user.username || '';
        } catch(err) {
            console.error('identify error: ', err);
            socket.emit('error-message', 'Server error during identify')
        }
    });

    // join a channels room 
    socket.on('join-channel', async (channelId) => {
        try {
            if(!socket.data.userId) {
                return socket.emit('error-message', 'You must identify before joining a channel');
            }

            const cid = toObjectId(channelId);

            if(!cid) {
                return socket.emit('error-message', 'Invalid channel id');
            }

            const channel = await getDb().collection('channels').findOne({ _id: cid });

            if(!channel) {
                return socket.emit('error-message', 'Channel not found');
            }

            // check if user is a member of THIS channel
            if(!channel.members.some(m => m.toString() === socket.data.userId)) {
                return socket.emit('error-message', 'You are not a member of this channel');
            }

            // if switching channels, leave previous and announce
            if(socket.data.currentChannel && socket.data.currentChannel !== channelId) {
                socket.leave(socket.data.currentChannel);
                socket.to(socket.data.currentChannel).emit('presence', {
                    type: 'leave',
                    email: socket.data.email,
                    text: `${socket.data.email} left the chat`
                });
            }

            socket.join(channelId);
            socket.data.currentChannel = channelId;

            // announce to everybody in the room
            socket.to(channelId).emit('presence', {
                type: 'join',
                email: socket.data.email,
                text: `${socket.data.email} joined the chat`
            });
        } catch(err) {
            console.error('join-channel error: ', err);
            socket.emit('error-message', 'Server error joining channel');
        }
    });

    // send a message to the channel
    socket.on('send-message', async ({ channelId, content }) => {
        try {
            if(!socket.data.userId) {
                return socket.emit('error-message', 'You must identify before sending messages');
            }

            const cid = toObjectId(channelId);

            if(!cid) {
                return socket.emit('error-message', 'Invalid channel id');
            }

            if(!content || typeof content !== 'string' || !content.trim()) {
                return socket.emit('error-message', 'Message cannot be empty');
            }

            const channel = await getDb().collection('channels').findOne({ _id: cid });

            if(!channel) {
                return socket.emit('error-message', 'Channel not found');
            }

            //must be a channel member to post
            if(!channel.members.some(m => m.toString() === socket.data.userId)) {
                return socket.emit('error-message', 'You are not a member of this channel');
            }

            const message = {
                channelId: cid,
                author: toObjectId(socket.data.userId),
                content: content.trim(),
                createdAt: new Date(),
                updatedAt: new Date() 
            };

            const result = await getDb().collection('messages').insertOne(message);
            message._id = result.insertedId;

            // bould same shape as GET api/messages for convenience to client
            const payload = toClient(message);
            payload.author = {
                _id: socket.data.userId,
                id: socket.data.userId,
                email: socket.data.email,
                username: socket.data.username
            };

            // broadcast to everybody in the chatroom including the sender
            io.to(channelId).emit('new-message', payload);
        } catch(err) {
            console.error('send-message error: ', err);
            socket.emit('error-message', 'Server error sending message');
        }
    });

    // explicit leave
    socket.on('leave-channel', (channelId) => {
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
        }
    });

    socket.on('disconnect', () => {
        console.log('Socket disconnected: ', socket.id);

        // announce the leave to whatever channel they were still in
        if(socket.data.currentChannel && socket.data.email) {
            socket.to(socket.data.currentChannel).emit('presence', {
                type: 'leave',
                email: socket.data.email,
                text: `${socket.data.email} left the chat`
            });
        }
    });
});

const PORT = 3000;

connectDB().then(() => {
    app.listen(PORT, () => { console.log(`Server running at port ${PORT}`) });
});
