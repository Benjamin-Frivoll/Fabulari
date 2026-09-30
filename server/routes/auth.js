const express = require('express');
const bcrypt = require('bcrypt');
const { getDb } = require('../data/db');
const { toObjectId, toClient } = require('../utils/dbHelpers');

const router = express.Router();
const SALT_ROUNDS = 10;

// POST api/register
router.post('/register', async (req, res) => {
    const { email, password } = req.body;

    if(!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const users = getDb().collection('users');
        const existingUser = await users.findOne({ email: email.toLowerCase() });

        if(existingUser) {
            return res.status(409).json({ error: 'An account with this email already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        const newUser = {
            email: email.toLowerCase(),
            username: '',
            password: hashedPassword,
            isSuperAdmin: false,
            groups: [],
            isBanned: false,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await users.insertOne(newUser);
        newUser._id = result.insertedId;

        //never sending the password back,even hashed
        const { password: _, ...userWithoutPassword } = toClient(newUser);    //pulls password out into a throwaway variable(_) and puts the rest of user into userWithoutPassword

        res.status(201).json(userWithoutPassword);
    } catch(err) {
        console.error('Register Error: ', err);
        res.status(500).json({ error: 'Server error during registration' })
    }
});

// POST api/login
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required to login' });
    }

    try {
        const users = getDb().collection('users');
        const user = await users.findOne({ email: email.toLowerCase() });

        if(!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        if(user.isBanned) {
            return res.status(403).json({ error: 'This account has been banned' });
        }

        const passwordMatches = await bcrypt.compare(password, user.password);

        if(!passwordMatches) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const { password: _, ...userWithoutPassword } = toClient(user);

        res.json(userWithoutPassword);
    } catch(err) {
        console.error('Login error: ', err);
        res.status(500).json({ error: 'Server error during login' });
    }
});

// PUT /api/users/:id
router.put('/users/:id', async (req, res) => {
    const { username, password } = req.body;

    const userId = toObjectId(req.params.id);

    if(!userId) {
        return res.status(400).json({ error: 'Invalid user id' });
    }

    try {
        const users = getDb().collection('users');
        const user = await users.findOne({ _id: userId });

        if(!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const update = { updatedAt: new Date() };

        if(username !== undefined) {
            update.username = username;
        }

        if(password) {
            update.password = await bcrypt.hash(password, SALT_ROUNDS);
        }

        await users.updateOne({ _id: userId }, { $set: update });

        const { password: _, ...userWithoutPassword } = toClient({ ...user, ...update });
        res.json(userWithoutPassword);
    } catch(err) {
        console.error('Update user error: ', err);
        res.status(500).json({ error: 'Server error updating user' });
    }
});


module.exports = router;