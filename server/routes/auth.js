const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const router = express.Router();

router.post('/login', async (req, res) => {
  const { name, password } = req.body;
  const user = await db.find('users', u => u.name === name && u.password === password);
  if (!user) return res.status(401).json({ error: '用户名或密码错误' });

  const token = crypto.randomBytes(32).toString('hex');
  await db.update('users', u => u.id === user.id, { token });
  res.json({ id: user.id, name: user.name, role: user.role, department: user.department, token });
});

router.get('/users', auth, async (req, res) => {
  const users = await db.filter('users', u => u.role === 'staff');
  res.json(users.map(u => ({ id: u.id, name: u.name, department: u.department })));
});

async function auth(req, res, next) {
  const token = req.headers['x-token'];
  if (!token) return res.status(401).json({ error: '请先登录' });
  const user = await db.find('users', u => u.token === token);
  if (!user) return res.status(401).json({ error: '登录已过期' });
  req.user = user;
  next();
}

module.exports = { router, auth };
