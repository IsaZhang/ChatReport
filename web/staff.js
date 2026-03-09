const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');
if (!user || !token) location.href = 'index.html';

document.getElementById('userName').textContent = user.name;

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-token': token }
  });
  return res.json();
}

async function loadProjects() {
  const projects = await request('/api/project/active');
  const html = projects.map(p => {
    const status = p.status === 'completed' ? '✅ 已完成' : '🔄 进行中';
    const timeline = p.timeline || [];
    const timelineHtml = timeline.slice(-5).reverse().map(t => {
      const date = new Date(t.date).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
      return `<div style="padding:5px 0;border-left:2px solid #007aff;padding-left:10px;margin-left:5px;">
        <small style="color:#999;">${date}</small> ${t.user_name}：${t.content}
      </div>`;
    }).join('');

    return `
      <div class="project">
        <h3>${p.name} ${status}</h3>
        <div class="project-info">
          🎯 目标：${p.target_value}${p.unit} | 📅 截止：${p.deadline} | 👥 参与：${p.participants.length}人
        </div>
        <div style="margin-top:10px;font-size:14px;">
          <strong>最近动态：</strong>
          ${timelineHtml || '<p style="color:#999;">暂无记录</p>'}
        </div>
      </div>
    `;
  }).join('');
  document.getElementById('projectList').innerHTML = html || '<p>暂无项目</p>';
}

function logout() {
  localStorage.clear();
  location.href = 'index.html';
}

loadProjects();
