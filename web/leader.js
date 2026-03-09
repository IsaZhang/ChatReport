const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');
if (!user || !token) location.href = 'index.html';

document.getElementById('userName').textContent = user.name;

async function request(url, options = {}) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', 'x-token': token }
    });

    if (res.status === 401) {
      alert('登录已过期，请重新登录');
      localStorage.clear();
      location.href = 'index.html';
      return;
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    return await res.json();
  } catch (e) {
    console.error('Request failed:', e);
    throw e;
  }
}

let allStaff = [];
let editingProjectId = null;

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
        <h3>${p.name} ${status}
          <button class="btn" style="background:#ffc107" onclick="editProject('${p.id}')">编辑</button>
          <button class="btn" style="background:#dc3545" onclick="deleteProject('${p.id}')">删除</button>
        </h3>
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

async function showCreateModal() {
  editingProjectId = null;
  document.getElementById('modalTitle').textContent = '创建新项目';
  document.getElementById('projectName').value = '';
  document.getElementById('targetValue').value = '';
  document.getElementById('unit').value = '';
  document.getElementById('deadline').value = '';
  document.getElementById('projectStatus').value = 'in_progress';
  document.getElementById('createModal').style.display = 'block';
  if (allStaff.length === 0) {
    allStaff = await request('/api/auth/users');
  }
  const html = allStaff.map(s =>
    `<label><input type="checkbox" value="${s.id}" class="staff-checkbox"> ${s.name} (${s.department})</label>`
  ).join('');
  document.getElementById('staffList').innerHTML = html;
}

async function editProject(id) {
  const projects = await request('/api/project/active');
  const project = projects.find(p => p.id === id);
  if (!project) return;

  editingProjectId = id;
  document.getElementById('modalTitle').textContent = '编辑项目';
  document.getElementById('projectName').value = project.name;
  document.getElementById('targetValue').value = project.target_value;
  document.getElementById('unit').value = project.unit;
  document.getElementById('deadline').value = project.deadline;
  document.getElementById('projectStatus').value = project.status;
  document.getElementById('createModal').style.display = 'block';

  if (allStaff.length === 0) {
    allStaff = await request('/api/auth/users');
  }
  const html = allStaff.map(s =>
    `<label><input type="checkbox" value="${s.id}" class="staff-checkbox" ${project.participants.includes(s.id) ? 'checked' : ''}> ${s.name} (${s.department})</label>`
  ).join('');
  document.getElementById('staffList').innerHTML = html;
}

function closeModal() {
  document.getElementById('createModal').style.display = 'none';
}

async function saveProject() {
  const name = document.getElementById('projectName').value;
  const target_value = parseInt(document.getElementById('targetValue').value);
  const unit = document.getElementById('unit').value;
  const deadline = document.getElementById('deadline').value;
  const status = document.getElementById('projectStatus').value;

  if (!name || !target_value || !unit || !deadline) {
    return alert('请填写完整信息');
  }

  const selectedStaff = Array.from(document.querySelectorAll('.staff-checkbox:checked')).map(cb => cb.value);
  const participants = [user.id, ...selectedStaff];

  try {
    if (editingProjectId) {
      await request('/api/project/edit', {
        method: 'POST',
        body: JSON.stringify({ id: editingProjectId, name, description: '', target_value, unit, deadline, status, participants })
      });
      alert('更新成功！');
    } else {
      await request('/api/project/create', {
        method: 'POST',
        body: JSON.stringify({ name, description: '', target_value, unit, deadline, status, participants })
      });
      alert('创建成功！');
    }
    closeModal();
    loadProjects();
  } catch (e) {
    alert('操作失败：' + e.message);
  }
}

async function deleteProject(id) {
  if (!confirm('确定删除此项目？')) return;
  await request(`/api/project/delete/${id}`, { method: 'DELETE' });
  loadProjects();
}

function logout() {
  localStorage.clear();
  location.href = 'index.html';
}

loadProjects();
