const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');;

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', authRoutes);

const PORT = 3000;

app.listen(PORT, () => { console.log(`Server running at port ${PORT}`) });