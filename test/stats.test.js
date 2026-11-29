// Common-sense checks on how player ratings turn into quality, across many
// player types and positions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impact, val } from '../public/js/balance.js';

const POSITIONS = [['ST', null], ['ST', 'MID'], ['WING', null], ['WING', 'MID'], ['MID', null], ['MID', 'CB'], ['CB', null], ['CB', 'MID'], [null, null]];
const STATS = ['att', 'def', 'phy', 'fb'];
const player = (r, [pos, alt]) => ({ id: 'x', att: r[0], def: r[1], phy: r[2], fb: r[3], gk: 1, pos, alt });
// Every rating combination 1–5 (625 of them), at every position.
const ALL = [];
for (let a = 1; a <= 5; a++) for (let d = 1; d <= 5; d++) for (let ph = 1; ph <= 5; ph++) for (let f = 1; f <= 5; f++) ALL.push([a, d, ph, f]);
// Quality on the same 50–99 scale as the OVR on player cards.
const LO = 3.5 * val(1);
const HI = 3.5 * val(5);
const ovr = (r, pos) => 50 + ((impact(player(r, pos)) - LO) / (HI - LO)) * 49;

test('raising any rating always raises quality, at every position', () => {
  for (const pos of POSITIONS) for (const r of ALL) for (let k = 0; k < 4; k++) {
    if (r[k] === 5) continue;
    const up = r.slice(); up[k]++;
    assert.ok(ovr(up, pos) > ovr(r, pos), `${pos} ${r} → ${STATS[k]}+1`);
  }
});

test('1, 2, 3, 4 and 5 all count differently', () => {
  for (const pos of POSITIONS) for (let k = 0; k < 4; k++) {
    const vals = [1, 2, 3, 4, 5].map((v) => { const r = [3, 3, 3, 3]; r[k] = v; return ovr(r, pos); });
    for (let i = 1; i < 5; i++) assert.ok(vals[i] > vals[i - 1], `${pos} ${STATS[k]} ${i}→${i + 1}`);
  }
});

test('one step in one rating moves the overall by a sensible amount (at most 4 points)', () => {
  for (const pos of POSITIONS) for (const r of ALL) for (let k = 0; k < 4; k++) {
    if (r[k] === 5) continue;
    const up = r.slice(); up[k]++;
    const gap = ovr(up, pos) - ovr(r, pos);
    assert.ok(gap >= 0.4 && gap <= 4, `${pos} ${r} ${STATS[k]}+1 moved ${gap.toFixed(2)}`);
  }
});

test('players with close ratings get close overalls', () => {
  // Two ratings one step apart each: never more than 7 points between them.
  for (const pos of POSITIONS) for (const r of ALL) {
    const near = r.map((v, i) => (i < 2 ? Math.min(5, v + 1) : v));
    assert.ok(ovr(near, pos) - ovr(r, pos) <= 7.001, `${pos} ${r} vs ${near}`);
  }
});

test('same ratings at average or better: same overall whatever the positions', () => {
  for (const r of ALL.filter((x) => x.every((v) => v >= 3))) {
    const base = ovr(r, ['ST', 'MID']);
    for (const pos of POSITIONS) assert.ok(Math.abs(ovr(r, pos) - base) < 1e-9, `${pos} ${r}`);
  }
});

test('weakness in what a position needs hurts more than weakness it doesn\'t need', () => {
  const drop = (pos, k) => { const r = [4, 4, 4, 4]; const low = r.slice(); low[k] = 1; return ovr(r, pos) - ovr(low, pos); };
  assert.ok(drop(['ST', null], 0) > drop(['ST', null], 1), 'striker: attack matters more than defense');
  assert.ok(drop(['CB', null], 1) > drop(['CB', null], 0), 'CB: defense matters more than attack');
  assert.ok(drop(['WING', null], 3) > drop(['ST', null], 3), 'tracking back matters more for a winger than a striker');
  assert.ok(drop(['MID', null], 1) > drop(['WING', null], 1), 'defense matters more for a mid than a winger');
});

test('a better player is always rated above a worse one', () => {
  for (const pos of POSITIONS) {
    assert.ok(ovr([5, 5, 5, 5], pos) > ovr([4, 4, 4, 4], pos));
    assert.ok(ovr([3, 3, 3, 3], pos) > ovr([2, 2, 2, 2], pos));
    assert.ok(Math.round(ovr([5, 5, 5, 5], pos)) === 99 && Math.round(ovr([1, 1, 1, 1], ['ST', null])) >= 50);
  }
});
