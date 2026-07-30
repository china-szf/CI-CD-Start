'use strict';

const http = require('http');
const { add } = require('./math');

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`CI/CD demo 运行中，1 + 2 = ${add(1, 2)}\n`);
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`服务已启动: http://localhost:${PORT}`);
  });
}

module.exports = server;
