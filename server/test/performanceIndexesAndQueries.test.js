import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import User from '../src/models/User.js';
import MenuItem from '../src/models/MenuItem.js';
import Order from '../src/models/Order.js';

const hasIndex = (model, expectedFields) =>
  model.schema
    .indexes()
    .some(([fields]) => JSON.stringify(fields) === JSON.stringify(expectedFields));

test('User, MenuItem, and Order models define performance indexes for common query shapes', () => {
  assert.equal(hasIndex(User, { branchId: 1, isActive: 1 }), true);
  assert.equal(hasIndex(User, { role: 1 }), true);
  assert.equal(hasIndex(MenuItem, { branchId: 1, availability: 1, category: 1 }), true);
  assert.equal(hasIndex(Order, { branchId: 1, cashierId: 1, status: 1, createdAt: -1 }), true);
});

test('orderController eliminates N+1 menu lookup in addItemsToOrder and redundant countDocuments in getAllOrders', async () => {
  const source = await readFile(new URL('../src/controllers/orderController.js', import.meta.url), 'utf8');

  assert.doesNotMatch(source, /Order\.countDocuments\(filter\)/);
  assert.doesNotMatch(source, /await MenuItem\.findById\(newItem\.menuItem\)/);
});

test('revenueController uses $facet and Promise.all for daily, monthly, and yearly endpoints', async () => {
  const source = await readFile(new URL('../src/controllers/revenueController.js', import.meta.url), 'utf8');

  const facetMatches = source.match(/\$facet:/g) || [];
  assert.ok(facetMatches.length >= 4, `Expected at least 4 $facet stages, found ${facetMatches.length}`);
  const promiseAllMatches = source.match(/Promise\.all\(/g) || [];
  assert.ok(promiseAllMatches.length >= 5, `Expected at least 5 Promise.all calls, found ${promiseAllMatches.length}`);
});
