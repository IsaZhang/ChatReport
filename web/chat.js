const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');
if (!user || !token) location.href = 'index.html';

document.getElementById('userName').textContent = user.name;

let sessionId = null;
let workItem = null;

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-token': token }
  });
  return res.json();
}

function addMessage(role, content) {
  const div = document.createElement('div');
  div.className = `message ${role}`;
  div.innerHTML = `<div class="message-content">${content}</div>`;
  document.getElementById('messages').appendChild(div);
  document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight;
}

async function startChat() {
  const data = await request('/api/chat/start', { method: 'POST' });
  sessionId = data.session_id;
  addMessage('bot', data.message);
}

async function sendMessage() {
  const input = document.getElementById('input');
  const message = input.value.trim();
  if (!message) return;

  addMessage('user', message);
  input.value = '';

  const data = await request('/api/chat/message', {
    method: 'POST',
    body: JSON.stringify({ session_id: sessionId, message })
  });

  if (data.should_end) {
    workItem = data.work_item;
    addMessage('bot', data.message);
    showWorkPreview(workItem);
  } else {
    addMessage('bot', data.message);
  }
}

function showWorkPreview(item) {
  const preview = `
    <div class="work-preview">
      <h4>${item.title}</h4>
      <p><strong>简述：</strong>${item.brief}</p>
      <p><strong>截止日期：</strong>${item.deadline || '未设置'}</p>
      <p><strong>详细信息：</strong></p>
      ${Object.entries(item.details).map(([k, v]) => `<p>• ${k}: ${v}</p>`).join('')}
      <button class="btn" onclick="submitWork()">确认提交</button>
      <button class="btn" style="background:#999" onclick="location.reload()">重新开始</button>
    </div>
  `;
  const div = document.createElement('div');
  div.className = 'message bot';
  div.innerHTML = `<div class="message-content">${preview}</div>`;
  document.getElementById('messages').appendChild(div);
}

async function submitWork() {
  await request('/api/chat/submit', {
    method: 'POST',
    body: JSON.stringify({ session_id: sessionId, work_item: workItem })
  });
  alert('提交成功！');
  location.href = 'staff.html';
}

function logout() {
  localStorage.clear();
  location.href = 'index.html';
}

startChat();
