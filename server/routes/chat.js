const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { chatWithBot, extractWorkItem } = require('../services/chat-bot');
const { identifyProject } = require('../services/project-bot');
const router = express.Router();

// 开始新对话
router.post('/start', async (req, res) => {
  const sessionId = uuidv4();
  const session = {
    id: sessionId,
    user_id: req.user.id,
    messages: [],
    created_at: new Date().toISOString()
  };
  await db.insert('chat_sessions', session);

  // 获取进行中的项目
  const projects = await db.filter('projects', p =>
    p.participants.includes(req.user.id) && p.status === 'in_progress'
  );

  // 获取3天未更新的项目
  const now = new Date();
  const staleProjects = projects.filter(p => {
    if (!p.timeline || p.timeline.length === 0) {
      const created = new Date(p.created_at);
      const daysSince = (now - created) / (1000 * 60 * 60 * 24);
      return daysSince >= 3;
    }
    const lastUpdate = new Date(p.timeline[p.timeline.length - 1].date);
    const daysSince = (now - lastUpdate) / (1000 * 60 * 60 * 24);
    return daysSince >= 3;
  });

  let greeting = "嗨，今天工作怎么样？";

  if (projects.length > 0) {
    greeting += `\n\n你目前有${projects.length}个进行中的项目：\n`;
    greeting += projects.map(p =>
      `- ${p.name} (目标${p.target_value}${p.unit}，截止${p.deadline})`
    ).join('\n');

    if (staleProjects.length > 0) {
      greeting += `\n\n⚠️ 提醒：${staleProjects.map(p => p.name).join('、')}已3天未更新`;
    }

    greeting += "\n\n今天是更新这些项目，还是有新任务？";
  }

  session.messages.push({ role: 'assistant', content: greeting });
  await db.update('chat_sessions', s => s.id === sessionId, { messages: session.messages });

  res.json({ session_id: sessionId, message: greeting });
});

// 发送消息
router.post('/message', async (req, res) => {
  const { session_id, message } = req.body;
  const session = await db.find('chat_sessions', s => s.id === session_id);
  if (!session) return res.status(404).json({ error: '会话不存在' });

  session.messages.push({ role: 'user', content: message });

  // 检查是否要结束对话
  const endKeywords = ['差不多', '提交', '就这些', '完了', '结束', '没了'];
  const shouldEnd = endKeywords.some(kw => message.includes(kw));

  if (shouldEnd) {
    const workItem = await extractWorkItem(session.messages, req.user.id, session.identified_project);

    console.log('=== 对话结束 ===');
    console.log('identified_project:', session.identified_project ? session.identified_project.name : 'null');
    console.log('工作内容:', workItem.brief);

    // 关联项目ID，但不在这里更新timeline（等用户确认提交后再更新）
    if (session.identified_project) {
      workItem.project_id = session.identified_project.id;
      console.log('工作已关联到项目:', session.identified_project.name);
    } else {
      console.log('警告：没有identified_project，工作未关联到任何项目');
    }

    await db.update('chat_sessions', s => s.id === session_id, {
      messages: session.messages,
      completed: true
    });
    return res.json({
      should_end: true,
      work_item: workItem,
      message: "好的，我帮你整理了一下工作内容，请确认："
    });
  }

  // 处理新项目创建确认
  if (session.pending_new_project && session.messages.filter(m => m.role === 'user').length === 2) {
    const confirmKeywords = ['是', '对', '是的', '新项目', '创建'];
    const isConfirmed = confirmKeywords.some(kw => message.includes(kw));

    if (isConfirmed) {
      const askDetailsMsg = '好的，请告诉我：\n1. 项目名称\n2. 目标值和单位（如：25人）\n3. 截止日期';
      session.messages.push({ role: 'assistant', content: askDetailsMsg });
      session.awaiting_project_details = true;
      await db.update('chat_sessions', s => s.id === session_id, {
        messages: session.messages,
        awaiting_project_details: true,
        pending_new_project: false
      });
      return res.json({ message: askDetailsMsg });
    } else {
      session.pending_new_project = false;
      await db.update('chat_sessions', s => s.id === session_id, { pending_new_project: false });
    }
  }

  // 处理项目详情输入并创建项目
  if (session.awaiting_project_details && session.messages.filter(m => m.role === 'user').length === 3) {
    const { extractProjectDetails } = require('../services/project-bot');
    const projectDetails = await extractProjectDetails(message);

    if (projectDetails) {
      const newProject = {
        id: uuidv4(),
        name: projectDetails.name,
        description: projectDetails.description || '',
        target_value: projectDetails.target_value,
        unit: projectDetails.unit,
        status: 'in_progress',
        deadline: projectDetails.deadline,
        participants: [req.user.id],
        timeline: [{
          date: new Date().toISOString(),
          user_id: req.user.id,
          user_name: req.user.name,
          content: '创建项目',
          type: 'create'
        }],
        created_at: new Date().toISOString()
      };
      await db.insert('projects', newProject);

      session.identified_project = newProject;
      session.awaiting_project_details = false;
      await db.update('chat_sessions', s => s.id === session_id, {
        messages: session.messages,
        identified_project: newProject,
        awaiting_project_details: false
      });

      const confirmMsg = `项目"${newProject.name}"已创建！现在继续说说你的工作吧。`;
      session.messages.push({ role: 'assistant', content: confirmMsg });
      await db.update('chat_sessions', s => s.id === session_id, { messages: session.messages });
      return res.json({ message: confirmMsg });
    }
  }

  // 尝试识别项目（仅在第一次用户消息时）
  if (session.messages.filter(m => m.role === 'user').length === 1 && !session.identified_project) {
    const project = await identifyProject(message, req.user.id);
    if (project) {
      session.identified_project = project;
      await db.update('chat_sessions', s => s.id === session_id, {
        messages: session.messages,
        identified_project: project
      });
      const confirmMsg = `这是"${project.name}"项目对吧？`;
      session.messages.push({ role: 'assistant', content: confirmMsg });
      await db.update('chat_sessions', s => s.id === session_id, { messages: session.messages });
      return res.json({ message: confirmMsg });
    } else {
      // 没有匹配的项目，询问是否创建新项目
      session.pending_new_project = true;
      await db.update('chat_sessions', s => s.id === session_id, {
        messages: session.messages,
        pending_new_project: true
      });
      const askMsg = `这是一个新项目吗？如果是，我可以帮你创建。`;
      session.messages.push({ role: 'assistant', content: askMsg });
      await db.update('chat_sessions', s => s.id === session_id, { messages: session.messages });
      return res.json({ message: askMsg });
    }
  }

  const botReply = await chatWithBot(session.messages);
  session.messages.push({ role: 'assistant', content: botReply });

  await db.update('chat_sessions', s => s.id === session_id, { messages: session.messages });
  res.json({ message: botReply });
});

// 确认提交工作
router.post('/submit', async (req, res) => {
  const { session_id, work_item } = req.body;

  // 保存工作项
  await db.insert('work_items', work_item);

  // 如果工作项关联了项目，更新项目timeline
  if (work_item.project_id) {
    const project = await db.find('projects', p => p.id === work_item.project_id);
    if (project) {
      if (!project.timeline) {
        project.timeline = [];
      }

      project.timeline.push({
        date: new Date().toISOString(),
        user_id: req.user.id,
        user_name: req.user.name,
        content: work_item.brief,
        type: 'work'
      });

      await db.update('projects', p => p.id === work_item.project_id, {
        timeline: project.timeline
      });

      console.log('✓ 工作已添加到项目timeline:', project.name);
    }
  }

  res.json({ ok: true });
});

module.exports = router;
