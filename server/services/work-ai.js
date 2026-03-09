const { callLLM } = require('./llm');

async function generateQuestions(title, brief) {
  const isTraining = title.includes('培训');
  const isData = title.includes('数据');

  let referenceQuestions = [];
  if (isTraining) {
    referenceQuestions = [
      "培训主题是什么？",
      "培训时长？",
      "培训效果如何？",
      "是否有考核？",
      "学员反馈？"
    ];
  } else if (isData) {
    referenceQuestions = [
      "是哪个医院、哪个城市？",
      "医生主任的需求还是团队内部需求？",
      "有什么新的数据洞见吗？"
    ];
  } else {
    referenceQuestions = [
      "今天具体完成了什么？",
      "目标的截止日期能如期交付吗？",
      "明天什么计划？",
      "今天工作状态如何？"
    ];
  }

  const messages = [{
    role: 'system',
    content: '你是工作汇报助手。分析员工的工作描述，判断哪些关键信息已经提供，哪些信息缺失。只针对缺失的信息生成追问。如果员工已经说得很清楚，就不要追问了。'
  }, {
    role: 'user',
    content: `员工工作描述：
标题：${title}
内容：${brief}

参考追问维度：${referenceQuestions.join('、')}

请分析这段描述，只针对缺失的关键信息生成2-4个追问。如果信息已经很完整，返回空数组[]。
直接返回JSON数组格式，例如：["问题1", "问题2"]`
  }];

  try {
    const response = await callLLM(messages, 0.3);
    const questions = JSON.parse(response);
    return Array.isArray(questions) ? questions : [];
  } catch (e) {
    console.error('AI追问生成失败:', e);
    return referenceQuestions.slice(0, 3);
  }
}

async function generateSummary(workItems) {
  if (workItems.length === 0) return "暂无工作记录";

  const messages = [{
    role: 'system',
    content: '你是工作汇报助手。请将多个员工的工作条目总结成简洁的部门汇报，突出关键进展和问题。'
  }, {
    role: 'user',
    content: `请总结以下工作：\n${workItems.map(w => `- ${w.title}: ${w.brief}`).join('\n')}`
  }];

  return await callLLM(messages, 0.7);
}

module.exports = { generateQuestions, generateSummary };
