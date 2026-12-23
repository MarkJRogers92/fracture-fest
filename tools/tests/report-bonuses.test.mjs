import test from 'node:test';
import assert from 'node:assert/strict';
import { arcadeBonuses } from '../../src/modules/report-results.mjs';

const run = extra => ({ parts: {}, fractures: 0, surfaces: new Set(), concussion: 0, hype: 0, ...extra });

test('landing outside the course pays one style bonus', () => {
  assert.deepEqual(arcadeBonuses(run(), 'lip'), []);
  assert.deepEqual(arcadeBonuses(run({ outfield: 'Out of the Park' }), 'lip'), [['Out of the Park', 'Landed outside the course', 1500]]);
  assert.equal(arcadeBonuses(run({ outfield: 'Man Overboard' }), 'lip')[0][0], 'Man Overboard');
});
