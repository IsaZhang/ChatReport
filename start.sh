#!/bin/bash
cd /Users/zyf/work-report/server
node app.js > /tmp/work-report.log 2>&1 &
echo "工作汇报系统已启动，访问 http://localhost:4000"
