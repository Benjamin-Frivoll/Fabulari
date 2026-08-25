const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { readData, writeData } = require('../data/storage');

const router = express.Router();
const SALT_ROUNDS = 10;

// POST api/register
router.post('/register', async (req, res) => {
    const { email, password } = req.body;

    if(!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    const users = await readData('users.json');

    const existingUser = users.find(u =>  u.email.toLowerCase() === email.toLowerCase() );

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

    users.push(newUser);
    await writeData('users.json', users);

    //never sending the password back,even hashed
    const { password: _, ...userWithoutPassword } = newUser;    //pulls password out into a throwaway variable(_) and puts the rest of user into userWithoutPassword
    res.status(201).json(userWithoutPassword);
});

// POST api/login
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if(!email || !password) {
        return res.status(400).json({ error: 'Email and password are required to login' });
    }

    const users = await readData('users.json');
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() );

    if(!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
    }

    if(user.isBanned) {
        return res.status(403).json({ error: 'This account has been banned' });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if(!passwordMatches) {
        return res.status(401).json({ error: 'invalid email or password' });
    }

    const { password: _, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
});

// PUT /api/users/:id
router.put('/users/:id', async (req, res) => {
    const { username, password } = req.body;
    const users = await readData('users.json');
    const user = users.find(u => u.id === req.params.id);

    if(!user) {
        return res.status(404).JSON({ error: 'user not found' });
    }

    if(username !== undefined) {
        user.username = username;
    }

    if(password) {
        const bcrypt = require('bcrypt');
        user.password = await bcrypt.hash(password, 10);
    }

    await writeData('users.json', users);

    const { password: _, ...userWithoutPassword } = user;

    res.json(userWithoutPassword);
});


module.exports = router;