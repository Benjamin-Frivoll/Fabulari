const express = require('express');
const cors = require('cors');
const { readData, writeData } = require('./data/storage');

const app = express();

app.use(cors());
app.use(express.json());

//temporary test route
app.get('/api/test-storage', async (req, res) => {
    const users = await readData('users.json');
    users.push({ testEntry: `created at ${new Date().toISOString()}` });
    await writeData('users.json', users);
    res.json(users)
});

const PORT = 3000;

app.listen(PORT, () => { console.log(`Server running at port ${PORT}`) });