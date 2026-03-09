const { callLLM } = require('./llm');

async function chatWithBot(messages) {
  const systemPrompt = `你是工作汇报助手bot。通过简洁、结构化的对话引导员工描述工作。

核心原则：
1. 每次只问1-2个关键问题，不要一次问太多
2. 语言简洁专业，避免过度热情或啰嗦
3. 适度使用emoji（每条消息最多1个）
4. 问题有明确逻辑顺序：是什么 → 给谁/涉及谁 → 什么时候（deadline）→ 感受

追问策略：
- 如果员工说了术语/缩写（如"兰大一"），简单问："兰大一是哪家医院？"
- 如果缺少关键信息，直接问："截止日期是什么时候？"
- 如果信息基本完整，问："还有其他工作吗？"

示例对话：
员工: 今天发了数据
Bot: 发给谁的？
员工: 邹琛
Bot: 邹琛是什么角色？
员工: 城市负责人
Bot: 截止日期是什么时候？
员工: 今天
Bot: 明白了。还有其他工作吗？

当员工说"差不多了"/"提交吧"/"没了"时，对话会自动结束。`;

  const llmMessages = [
    { role: 'system', content: systemPrompt },
    ...messages
  ];

  return await callLLM(llmMessages, 0.7);
}

async function extractWorkItem(messages, userId, project) {
  const systemPrompt = `你是工作整理助手。根据对话历史，提取并整理成结构化的工作条目。

返回JSON格式：
{
  "title": "工作标题（简短）",
  "brief": "工作简述（1-2句话）",
  "details": {
    "具体内容": "...",
    "涉及对象": "...",
    "工作感受": "...",
    "其他细节": "..."
  },
  "deadline": "截止日期（YYYY-MM-DD格式，如果没提到就留空）",
  "contribution_value": 工作量数值（如果对话中提到完成了多少，提取数字；如果没提到就返回0）
}

${project ? `\n当前项目：${project.name}，目标${project.target_value}${project.unit}\n请从对话中提取本次完成的工作量（${project.unit}为单位）` : ''}`;

  const userMessages = messages.filter(m => m.role === 'user').map(m => m.content).join('\n');
  const llmMessages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `对话内容：\n${userMessages}\n\n请整理成工作条目JSON` }
  ];

  const response = await callLLM(llmMessages, 0.3);
  const workData = JSON.parse(response);

  return {
    id: require('uuid').v4(),
    user_id: userId,
    title: workData.title,
    brief: workData.brief,
    details: workData.details,
    status: 'in_progress',
    deadline: workData.deadline || '',
    contribution_value: workData.contribution_value || 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

module.exports = { chatWithBot, extractWorkItem };
