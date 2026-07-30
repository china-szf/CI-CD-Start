'use strict';

const test = require('node:test');
const assert = require('node:assert');
const server = require('../src/server');

test('/health 返回 ok', async () => {
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  const res = await fetch(`http://127.0.0.1:${port}/health`);
  assert.strictEqual(res.status, 200);

  const body = await res.json();
  assert.strictEqual(body.status, 'ok');

  await new Promise((resolve) => server.close(resolve));
});
