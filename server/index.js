const express = require('express');
const cors = require('cors');
const { connectDB } = require('./data/db');
const authRoutes = require('./routes/auth');
const groupRoutes = require('./routes/groups');
const channelRoutes = require('./routes/channels');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', authRoutes);
app.use('/api', groupRoutes);
app.use('/api', channelRoutes);

const PORT = 3000;

connectDB().then(() => {
    app.listen(PORT, () => { console.log(`Server running at port ${PORT}`) });
});
