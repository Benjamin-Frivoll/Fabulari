const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { connectDB } = require('./data/db');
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

    socket.on('disconnect', () => {
        console.log('Socket disconnected: ', socket.id);
    });
});

const PORT = 3000;

connectDB().then(() => {
    app.listen(PORT, () => { console.log(`Server running at port ${PORT}`) });
});
