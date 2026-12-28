import assert from 'node:assert/strict';
import test from 'node:test';
import { rowsOf, sectionsAlong } from './routePosition.mjs';

const line = coordinates => ({ type: 'LineString', coordinates }),
  near = (value, wanted, slack = 0.002) => assert.ok(Math.abs(value - wanted) < slack, `${value} is not ${wanted}`);

test('one section in the middle of a straight route', () => {
  const [piece] = sectionsAlong(
    line([
      [75, 12],
      [75.01, 12],
    ]),
    [
      {
        geometry: line([
          [75.002, 12],
          [75.005, 12],
        ]),
        length: 300,
      },
    ],
    1000,
  );
  near(piece.from, 0.2);
  near(piece.to, 0.5);
});
test('a section returned in the opposite direction keeps its place', () => {
  const [piece] = sectionsAlong(
    line([
      [75, 12],
      [75.01, 12],
    ]),
    [
      {
        geometry: line([
          [75.005, 12],
          [75.002, 12],
        ]),
        length: 300,
      },
    ],
    1000,
  );
  near(piece.from, 0.2);
  near(piece.to, 0.5);
});
test('a route that enters a zone twice gives two pieces', () => {
  const geometry = {
      type: 'MultiLineString',
      coordinates: [
        [
          [75.006, 12],
          [75.008, 12],
        ],
        [
          [75.001, 12],
          [75.003, 12],
        ],
      ],
    },
    pieces = sectionsAlong(
      line([
        [75, 12],
        [75.01, 12],
      ]),
      [{ geometry, length: 400 }],
      1000,
    );
  assert.equal(pieces.length, 2);
  near(pieces[0].from, 0.1);
  near(pieces[1].to, 0.8);
});
test('a route that comes back over itself is placed on the right pass', () => {
  // Out for 1000 and back for 1000, slightly beside the first pass.
  const route = line([
      [75, 0],
      [75.01, 0],
      [75.01, 0.00001],
      [75, 0.00001],
    ]),
    [piece] = sectionsAlong(
      route,
      [
        {
          geometry: line([
            [75.004, 0.00001],
            [75.002, 0.00001],
          ]),
          length: 200,
        },
      ],
      2000,
    );
  near(piece.from, 0.8);
  near(piece.to, 0.9);
});
test('a section across a corner follows the route, not the straight line', () => {
  const route = line([
      [75, 0],
      [75.01, 0],
      [75.01, 0.01],
    ]),
    [piece] = sectionsAlong(
      route,
      [
        {
          geometry: line([
            [75.008, 0],
            [75.01, 0],
            [75.01, 0.002],
          ]),
          length: 400,
        },
      ],
      2000,
    );
  near(piece.from, 0.4);
  near(piece.to, 0.6);
});
test('separate parts of a route follow each other', () => {
  const route = {
      type: 'MultiLineString',
      coordinates: [
        [
          [75, 0],
          [75.01, 0],
        ],
        [
          [75.02, 0],
          [75.03, 0],
        ],
      ],
    },
    [piece] = sectionsAlong(
      route,
      [
        {
          geometry: line([
            [75.02, 0],
            [75.025, 0],
          ]),
          length: 500,
        },
      ],
      2000,
    );
  near(piece.from, 0.5);
  near(piece.to, 0.75);
});
test('nothing is drawn when the picture would not agree with the server', () => {
  const route = line([
    [75, 12],
    [75.01, 12],
  ]);
  assert.equal(
    sectionsAlong(
      route,
      [
        {
          geometry: line([
            [75.002, 12],
            [75.005, 12],
          ]),
          length: 600,
        },
      ],
      1000,
    ),
    null,
  );
  assert.equal(sectionsAlong(route, [{ geometry: { type: 'Point', coordinates: [75, 12] }, length: 1 }], 1000), null);
  assert.equal(sectionsAlong(null, [], 1000), null);
  assert.deepEqual(sectionsAlong(route, [], 1000), []);
});
test('zones that overlap take separate rows', () => {
  const rows = rowsOf([
    { index: 0, from: 0.1, to: 0.5 },
    { index: 1, from: 0.4, to: 0.7 },
    { index: 2, from: 0.5, to: 0.6 },
  ]);
  assert.deepEqual(
    rows.map(piece => [piece.index, piece.row]),
    [
      [0, 0],
      [1, 1],
      [2, 0],
    ],
  );
});
