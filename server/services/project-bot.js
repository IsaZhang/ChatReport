const { callLLM } = require('./llm');
const db = require('../db');

async function identifyProject(userMessage, userId) {
  const projects = await db.filter('projects', p =>
    p.participants.includes(userId) && p.status === 'in_progress'
  );

  if (projects.length === 0) return null;

  const messages = [{
    role: 'system',
    content: '你是项目识别助手。根据员工的工作描述，判断属于哪个项目。返回JSON格式：{"project_id": "项目ID", "confidence": 0.9}'
  }, {
    role: 'user',
    content: `员工说：${userMessage}\n\n进行中的项目：\n${projects.map(p => `- ${p.id}: ${p.name} (${p.description})`).join('\n')}\n\n请判断属于哪个项目，如果不确定返回null`
  }];

  try {
    const response = await callLLM(messages, 0.3);
    const result = JSON.parse(response);
    return result.project_id ? projects.find(p => p.id === result.project_id) : null;
  } catch (e) {
    return null;
  }
}

async function getStaleProjects(userId) {
  const projects = await db.filter('projects', p =>
    p.participants.includes(userId) && p.status === 'in_progress'
  );

  const now = new Date();
  return projects.filter(p => {
    const lastUpdate = new Date(p.last_update);
    const daysSince = (now - lastUpdate) / (1000 * 60 * 60 * 24);
    return daysSince >= 3;
  });
}

async function extractProjectDetails(userMessage) {
  const messages = [{
    role: 'system',
    content: '从用户消息中提取项目信息。返回JSON：{"name":"项目名","target_value":数字,"unit":"单位","deadline":"YYYY-MM-DD","description":"描述"}。如果信息不完整返回null。'
  }, {
    role: 'user',
    content: userMessage
  }];

  try {
    const response = await callLLM(messages, 0.3);
    return JSON.parse(response);
  } catch (e) {
    return null;
  }
}

module.exports = { identifyProject, getStaleProjects, extractProjectDetails };
