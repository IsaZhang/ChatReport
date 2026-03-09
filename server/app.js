require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { router: authRoutes, auth } = require('./routes/auth');
const workRoutes = require('./routes/work');
const chatRoutes = require('./routes/chat');
const projectRoutes = require('./routes/project');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('../web'));

app.get('/', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/work', auth, workRoutes);
app.use('/api/chat', auth, chatRoutes);
app.use('/api/project', auth, projectRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`工作汇报系统运行在 http://localhost:${PORT}`);
  console.log(`局域网访问地址：http://[你的IP地址]:${PORT}`);
});
