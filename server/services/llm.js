require('dotenv').config();
const axios = require('axios');

const API_KEY = process.env.LLM_API_KEY;
const API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

async function callLLM(messages, temperature = 0.7) {
  const response = await axios.post(API_URL, {
    model: 'qwen-plus',
    messages,
    temperature
  }, {
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  return response.data.choices[0].message.content;
}

module.exports = { callLLM };
