const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { generateQuestions, generateSummary } = require('../services/work-ai');
const router = express.Router();

// 获取AI追问
router.post('/questions', async (req, res) => {
  const { title, brief } = req.body;
  const questions = await generateQuestions(title, brief);
  res.json({ questions });
});

// 添加工作条目
router.post('/add', async (req, res) => {
  const { title, brief, details, deadline } = req.body;
  const work = {
    id: uuidv4(),
    user_id: req.user.id,
    title,
    brief,
    details,
    status: 'in_progress',
    deadline,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  await db.insert('work_items', work);
  res.json({ ok: true, work });
});

// 获取所有工作（全员可见）
router.get('/list', async (req, res) => {
  const items = await db.filter('work_items', () => true);
  const users = await db.filter('users', () => true);
  const result = items.map(item => {
    const user = users.find(u => u.id === item.user_id);
    return { ...item, user_name: user?.name, user_department: user?.department };
  });
  res.json(result);
});

// 获取部门汇总
router.get('/summary', async (req, res) => {
  const items = await db.filter('work_items', () => true);
  const users = await db.filter('users', () => true);

  const departments = {};
  items.forEach(item => {
    const user = users.find(u => u.id === item.user_id);
    if (!user || !user.department) return;
    if (!departments[user.department]) departments[user.department] = [];
    departments[user.department].push({ ...item, user_name: user.name, user_department: user.department });
  });

  const summaries = {};
  for (const dept in departments) {
    summaries[dept] = {
      items: departments[dept],
      summary: await generateSummary(departments[dept])
    };
  }
  res.json(summaries);
});

module.exports = router;
