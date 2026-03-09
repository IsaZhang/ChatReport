const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const router = express.Router();

// 获取所有进行中的项目（全员可见，按最新更新时间倒序）
router.get('/active', async (req, res) => {
  const projects = await db.filter('projects', p => p.status === 'in_progress');

  // 按最新更新时间倒序排列
  projects.sort((a, b) => {
    const aLastUpdate = a.timeline && a.timeline.length > 0
      ? new Date(a.timeline[a.timeline.length - 1].date)
      : new Date(a.created_at);
    const bLastUpdate = b.timeline && b.timeline.length > 0
      ? new Date(b.timeline[b.timeline.length - 1].date)
      : new Date(b.created_at);
    return bLastUpdate - aLastUpdate;
  });

  res.json(projects);
});

// 创建项目
router.post('/create', async (req, res) => {
  const { name, description, target_value, unit, deadline, participants } = req.body;
  const project = {
    id: uuidv4(),
    name,
    description,
    target_value,
    unit,
    status: 'in_progress',
    deadline,
    participants,
    timeline: [{
      date: new Date().toISOString(),
      user_id: req.user.id,
      user_name: req.user.name,
      content: '创建项目',
      type: 'create'
    }],
    created_at: new Date().toISOString()
  };
  await db.insert('projects', project);
  res.json(project);
});

// 更新项目进度
router.post('/update', async (req, res) => {
  const { project_id, content } = req.body;
  const project = await db.find('projects', p => p.id === project_id);
  if (!project) return res.status(404).json({ error: '项目不存在' });

  project.timeline.push({
    date: new Date().toISOString(),
    user_id: req.user.id,
    user_name: req.user.name,
    content,
    type: 'update'
  });

  await db.update('projects', p => p.id === project_id, {
    timeline: project.timeline
  });

  res.json({ ok: true });
});

// 编辑项目
router.post('/edit', async (req, res) => {
  const { id, name, description, target_value, unit, deadline, status, participants } = req.body;
  const project = await db.find('projects', p => p.id === id);
  if (!project) return res.status(404).json({ error: '项目不存在' });

  await db.update('projects', p => p.id === id, {
    name, description, target_value, unit, deadline, status, participants,
    last_update: new Date().toISOString()
  });

  res.json({ ok: true });
});

// 删除项目
router.delete('/delete/:id', async (req, res) => {
  const projects = await db.filter('projects', () => true);
  const filtered = projects.filter(p => p.id !== req.params.id);
  require('fs').writeFileSync(
    require('path').join(__dirname, '../store/projects.json'),
    JSON.stringify(filtered, null, 2)
  );
  res.json({ ok: true });
});

module.exports = router;
