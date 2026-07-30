'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const distDir = path.join(root, 'dist');

// 清理旧产物。某些受限环境会拦截删除操作，失败时不阻断构建，
// 因为后续的 copyFileSync / writeFileSync 本身就是覆盖写入。
try {
  fs.rmSync(distDir, { recursive: true, force: true });
} catch (err) {
  console.warn('清理 dist/ 失败，改为覆盖写入:', err.message);
}
fs.mkdirSync(distDir, { recursive: true });

fs.copyFileSync(
  path.join(root, 'src', 'math.js'),
  path.join(distDir, 'math.js')
);

fs.copyFileSync(
  path.join(root, 'src', 'server.js'),
  path.join(distDir, 'server.js')
);

const meta = {
  name: require(path.join(root, 'package.json')).name,
  version: require(path.join(root, 'package.json')).version,
  builtAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || 'local'
};

fs.writeFileSync(
  path.join(distDir, 'build-info.json'),
  JSON.stringify(meta, null, 2)
);

console.log('构建完成 -> dist/');
console.log(JSON.stringify(meta, null, 2));
