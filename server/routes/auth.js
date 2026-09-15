const express = require('express');
const bcrypt = require('bcrypt');
const User = require('../models/User');

const router = express.Router();
const SALT_ROUNDS = 10;

const crypto = require('crypto');
const { readData, writeData } = require('../data/storage');

// POST api/register
router.post('/register', async (req, res) => {
    const { email, password } = req.body;

    if(!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const existingUser = await User.findOne({ email: email.toLowerCase() });

        if(existingUser) {
            return res.status(409).json({ error: 'An account with this email already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        const newUser = {
            id: crypto.randomUUID(),    //built in Node unique id generator(crypto.randomUUID())
            email: email.toLowerCase(),
            username: '',
            password: hashedPassword,
            isSuperAdmin: false,
            groups: [],
            isBanned: false
        };

        //never sending the password back,even hashed
        const { password: _, ...userWithoutPassword } = newUser.toObject();    //pulls password out into a throwaway variable(_) and puts the rest of user into userWithoutPassword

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
        const user = await User.findOne({ email: email.toLowerCase });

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

        const { password: _, ...userWithoutPassword } = user.toObject();

        res.json(userWithoutPassword);
    } catch(err) {
        console.error('Login error: ', err);
        res.status(500).json({ error: 'Server error during login' });
    }
});

// PUT /api/users/:id
router.put('/users/:id', async (req, res) => {
    const { username, password } = req.body;

    try {
        const user = await User.findById(req.params.id);

        if(!User) {
            return res.status(404).json({ error: 'User not found' });
        }

        if(username !== undefined) {
            user.username = username;
        }

        if(password) {
            user.password = await bcrypt.hash(password, SALT_ROUNDS);
        }

        await user.save();

        const { password: _, ...userWithoutPassword } = user.toObject();
        res.json(userWithoutPassword);
    } catch(err) {
        console.error('Update user error: ', err);
        res.status(500).json({ error: 'Server error updating user' });
    }
});


module.exports = router;