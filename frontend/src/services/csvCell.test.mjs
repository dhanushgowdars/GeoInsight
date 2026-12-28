import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell } from './csvCell.mjs';

test('neutralises spreadsheet formulas in untrusted strings only', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('  @cmd'), '"\'  @cmd"');
  assert.equal(csvCell(-8.004802), '"-8.004802"');
  assert.equal(csvCell(null), '""');
});
