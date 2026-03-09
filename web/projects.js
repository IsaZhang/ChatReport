const user = JSON.parse(localStorage.getItem('user'));
const token = localStorage.getItem('token');
if (!user || !token) location.href = 'index.html';

// 如果是领导，显示创建按钮
if (user.role === 'leader') {
  document.getElementById('createBtn').style.display = 'inline-block';
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-token': token }
  });
  if (res.status === 401) {
    alert('登录已过期');
    localStorage.clear();
    location.href = 'index.html';
    return;
  }
  return res.json();
}

async function loadProjects() {
  const projects = await request('/api/project/active');
  const html = projects.map(p => {
    const progress = p.target_value > 0 ? Math.round((p.current_value / p.target_value) * 100) : 0;
    const status = p.status === 'completed' ? '✅ 已完成' : '🔄 进行中';
    const editBtn = user.role === 'leader' ? `<button class="btn" style="background:#ffc107" onclick="editProject('${p.id}')">编辑</button>` : '';
    const deleteBtn = user.role === 'leader' ? `<button class="btn" style="background:#dc3545" onclick="deleteProject('${p.id}')">删除</button>` : '';
    return `
      <div class="project">
        <h3>${p.name} ${status} ${editBtn} ${deleteBtn}</h3>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${progress}%">${progress}%</div>
        </div>
        <div class="project-info">
          📊 进度：${p.current_value}/${p.target_value}${p.unit} |
          📅 截止：${p.deadline} |
          👥 参与者：${p.participants.length}人
        </div>
      </div>
    `;
  }).join('');
  document.getElementById('projects').innerHTML = html || '<p>暂无项目</p>';
}

let allStaff = [];
let editingProjectId = null;

async function showCreateModal() {
  editingProjectId = null;
  document.getElementById('modalTitle').textContent = '创建新项目';
  document.getElementById('projectName').value = '';
  document.getElementById('projectDesc').value = '';
  document.getElementById('targetValue').value = '';
  document.getElementById('unit').value = '';
  document.getElementById('deadline').value = '';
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
  document.getElementById('projectDesc').value = project.description;
  document.getElementById('targetValue').value = project.target_value;
  document.getElementById('unit').value = project.unit;
  document.getElementById('deadline').value = project.deadline;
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

async function createProject() {
  const name = document.getElementById('projectName').value;
  const description = document.getElementById('projectDesc').value;
  const target_value = parseInt(document.getElementById('targetValue').value);
  const unit = document.getElementById('unit').value;
  const deadline = document.getElementById('deadline').value;

  if (!name || !target_value || !unit || !deadline) {
    return alert('请填写完整信息');
  }

  const selectedStaff = Array.from(document.querySelectorAll('.staff-checkbox:checked')).map(cb => cb.value);
  const participants = [user.id, ...selectedStaff];

  try {
    if (editingProjectId) {
      await request('/api/project/edit', {
        method: 'POST',
        body: JSON.stringify({ id: editingProjectId, name, description, target_value, unit, deadline, participants })
      });
      alert('更新成功！');
    } else {
      await request('/api/project/create', {
        method: 'POST',
        body: JSON.stringify({ name, description, target_value, unit, deadline, participants })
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

loadProjects();
