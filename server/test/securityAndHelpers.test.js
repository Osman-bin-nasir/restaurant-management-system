import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  escapeRegex,
  escapeHtml,
  parsePagination,
  assertBranchAccess,
  calculateSplitAmounts,
} from '../src/utils/helpers.js';
import { sanitizeRequest, sanitizeValue } from '../src/middleware/sanitize.js';
import { buildOrderFilter } from '../src/services/orderService.js';
import parcelOrderRoutes from '../src/routes/ParcelOrderRoutes.js';
import Order from '../src/models/Order.js';
import User from '../src/models/User.js';

test('sanitizeValue strips MongoDB operators, dotted keys, and prototype-pollution keys recursively', () => {
  const nullProtoQuery = Object.create(null);
  nullProtoQuery.$ne = 'admin';
  nullProtoQuery.status = 'placed';

  const payload = {
    email: { $gt: '' },
    'nested.path': 'bad',
    items: [{ name: 'Burger', $where: '1==1' }],
    safe: 'ok',
    query: nullProtoQuery,
  };

  sanitizeValue(payload);

  assert.deepEqual(payload.email, {});
  assert.equal('nested.path' in payload, false);
  assert.deepEqual(payload.items, [{ name: 'Burger' }]);
  assert.equal(payload.safe, 'ok');
  assert.equal('$ne' in payload.query, false);
  assert.equal(payload.query.status, 'placed');
});

test('sanitizeRequest mutates Express-5 read-only req.query in place without throwing', () => {
  const queryObj = Object.create(null);
  queryObj.$gt = '';
  queryObj.page = '1';

  const req = {
    body: { $set: { role: 'admin' }, name: 'Chef' },
    params: { id: '123' },
  };
  Object.defineProperty(req, 'query', {
    get: () => queryObj,
    enumerable: true,
  });

  let nextCalled = false;
  sanitizeRequest(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal('$gt' in req.query, false);
  assert.equal(req.query.page, '1');
  assert.equal('$set' in req.body, false);
  assert.equal(req.body.name, 'Chef');
});

test('escapeRegex and escapeHtml neutralize untrusted user input', () => {
  assert.equal(escapeRegex('a+b*(c)?[0-9]$^'), 'a\\+b\\*\\(c\\)\\?\\[0-9\\]\\$\\^');
  assert.equal(
    escapeHtml('<script>alert("xss" & \'1\')</script>'),
    '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;',
  );
});

test('parsePagination enforces sane defaults and upper limit clamps', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 10, skip: 0 });
  assert.deepEqual(parsePagination({ page: '-5', limit: '99999' }, { maxLimit: 100 }), {
    page: 1,
    limit: 100,
    skip: 0,
  });
  assert.deepEqual(parsePagination({ page: '3', limit: '25' }), {
    page: 3,
    limit: 25,
    skip: 50,
  });
});

test('calculateSplitAmounts divides bills so parts always sum exactly to totalAmount', () => {
  const threeWay = calculateSplitAmounts(100, 3);
  assert.deepEqual(threeWay, [33.34, 33.33, 33.33]);
  assert.equal(Number(threeWay.reduce((a, b) => a + b, 0).toFixed(2)), 100);

  const fourWay = calculateSplitAmounts(101.03, 4);
  assert.equal(fourWay.length, 4);
  assert.equal(Number(fourWay.reduce((a, b) => a + b, 0).toFixed(2)), 101.03);
});

test('assertBranchAccess allows admins and matching branches, rejects cross-branch access', () => {
  const branchA = new mongoose.Types.ObjectId();
  const branchB = new mongoose.Types.ObjectId();

  assert.doesNotThrow(() => assertBranchAccess(branchA, { role: 'admin', branchId: branchB }));
  assert.doesNotThrow(() => assertBranchAccess(branchA, { role: 'manager', branchId: branchA }));
  assert.throws(
    () => assertBranchAccess(branchA, { role: 'manager', branchId: branchB }, 'Order'),
    (error) => error.statusCode === 403,
  );
});

test('ParcelOrderRoutes registers /stats and /queue/kitchen before /:id parameter route', () => {
  const paths = parcelOrderRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => layer.route.path);

  const statsIndex = paths.indexOf('/stats');
  const queueIndex = paths.indexOf('/queue/kitchen');
  const idIndex = paths.indexOf('/:id');

  assert.ok(statsIndex !== -1, '/stats route must exist');
  assert.ok(queueIndex !== -1, '/queue/kitchen route must exist');
  assert.ok(idIndex !== -1, '/:id route must exist');
  assert.ok(statsIndex < idIndex, '/stats must be registered before /:id');
  assert.ok(queueIndex < idIndex, '/queue/kitchen must be registered before /:id');
});

test('buildOrderFilter escapes search regex and validates tableId', () => {
  const branchId = new mongoose.Types.ObjectId().toString();
  const tableId = new mongoose.Types.ObjectId().toString();

  const filter = buildOrderFilter({
    query: { tableId, searchTerm: 'ORD+(1)*' },
    user: { role: 'manager', branchId },
  });

  assert.equal(filter.tableId.toString(), tableId);
  assert.ok(filter.$or[0].orderNumber instanceof RegExp);
  assert.equal(filter.$or[0].orderNumber.source, 'ORD\\+\\(1\\)\\*');

  assert.throws(
    () => buildOrderFilter({ query: { tableId: 'not-an-id' }, user: { role: 'manager', branchId } }),
    (error) => error.statusCode === 400,
  );
});

test('Order and User schemas persist required audit fields', () => {
  assert.ok(Order.schema.path('payment.status'), 'Order.payment.status must be defined');
  assert.ok(Order.schema.path('payment.voided.reason'), 'Order.payment.voided.reason must be defined');
  assert.ok(
    Order.schema.path('items').schema.path('statusHistory').schema.path('note'),
    'Order.items.statusHistory.note must be defined',
  );
  assert.ok(User.schema.path('contact'), 'User.contact must be defined');
  assert.ok(User.schema.path('createdAt'), 'User timestamps must be enabled');
});
