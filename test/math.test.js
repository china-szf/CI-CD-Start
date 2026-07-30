'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { add, divide } = require('../src/math');

test('add 正常相加', () => {
  assert.strictEqual(add(1, 2), 3);
  assert.strictEqual(add(-1, 1), 0);
});

test('add 遇到非数字应抛错', () => {
  assert.throws(() => add('1', 2), TypeError);
});

test('divide 正常相除', () => {
  assert.strictEqual(divide(6, 3), 2);
});

test('divide 除数为 0 应抛错', () => {
  assert.throws(() => divide(1, 0), RangeError);
});
