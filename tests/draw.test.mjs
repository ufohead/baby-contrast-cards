import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIZE, circle, ellipse, rect, line, path, poly, g, dot,
  starPoints, bezier, toPath, ngon, sinePath, spiralPath, arcPath, ring,
  smile, eye, eyeOpen, eyeClosed, blobPath, catmullRom, clipDef, clipped,
} from '../scripts/lib-draw.mjs';

function assertSvgFragment(markup) {
  assert.equal(typeof markup, 'string');
  assert.ok(markup.length > 0);
  assert.match(markup, /^</);
  assert.doesNotMatch(markup, /NaN|undefined|null/);
  const opens = markup.match(/<(circle|ellipse|rect|line|path|polygon|g)\b/g) || [];
  assert.ok(opens.length > 0, 'expected at least one SVG element');
}

describe('lib-draw helpers', () => {
  it('uses a 1024 canvas', () => {
    assert.equal(SIZE, 1024);
  });

  it('emits well-formed primitive fragments', () => {
    assertSvgFragment(circle(10, 20, 5));
    assertSvgFragment(ellipse(10, 20, 8, 4));
    assertSvgFragment(rect(1, 2, 30, 40, { rx: 4 }));
    assertSvgFragment(line(0, 0, 10, 10));
    assertSvgFragment(path('M 0 0 L 10 10'));
    assertSvgFragment(poly([[0, 0], [10, 0], [5, 8]]));
    assertSvgFragment(g(circle(1, 1, 1), { transform: 'rotate(10 1 1)' }));
    assertSvgFragment(dot(4, 5, 6));
    assert.match(circle(10, 20, 5), /cx="10"/);
    assert.match(circle(10, 20, 5), /cy="20"/);
    assert.match(dot(4, 5, 6), /fill="#000"/);
  });

  it('builds star, polygon, and ring point sets', () => {
    const star = starPoints(100, 100, 40, 16, 5);
    assert.equal(star.length, 10);
    const pent = ngon(0, 0, 10, 5);
    assert.equal(pent.length, 5);
    const pts = ring(0, 0, 10, 4, 0);
    assert.equal(pts.length, 4);
    assert.ok(Math.abs(pts[0][0] - 10) < 1e-9);
    assert.ok(Math.abs(pts[0][1]) < 1e-9);
  });

  it('samples bezier curves and path strings', () => {
    const pts = bezier([0, 0], [0, 10], [10, 10], [10, 0], 4);
    assert.equal(pts.length, 5);
    assert.deepEqual(pts[0], [0, 0]);
    assert.deepEqual(pts[4], [10, 0]);
    assert.equal(toPath([[1, 2], [3, 4]], true), 'M 1.0 2.0 L 3.0 4.0 Z');
  });

  it('builds sine, spiral, and arc paths', () => {
    const sine = sinePath(0, 100, 50, 10, 2, 8);
    assert.match(sine, /^M /);
    assert.doesNotMatch(sine, /NaN/);
    const spiral = spiralPath(50, 50, 4, 40, 2, 12);
    assert.match(spiral, /^M /);
    const arc = arcPath(0, 0, 10, 0, 90);
    assert.match(arc, /A 10 10 0 0 1 /);
    const longArc = arcPath(0, 0, 10, 0, 270);
    assert.match(longArc, /A 10 10 0 1 1 /);
  });

  it('builds face parts and smooth blob outlines', () => {
    assertSvgFragment(smile(50, 50, 20));
    assertSvgFragment(eye(10, 10));
    assertSvgFragment(eyeOpen(10, 10));
    assertSvgFragment(eyeClosed(10, 10));
    const blob = blobPath([[40, 40, 20], [70, 42, 18]], { samples: 36 });
    assert.match(blob, /^M /);
    assert.match(blob, /C /);
    assert.match(blob, /Z$/);
    const smooth = catmullRom([[0, 0], [10, 4], [20, 0], [30, 6]], false);
    assert.match(smooth, /^M /);
    assert.match(smooth, /C /);
  });

  it('clips patterned fills to a silhouette', () => {
    const def = clipDef('body', circle(50, 50, 20, { fill: '#fff', sw: 0, stroke: 'none' }));
    assert.match(def, /<clipPath id="body">/);
    const body = clipped('body', line(10, 50, 90, 50, { sw: 8 }));
    assert.match(body, /clip-path="url\(#body\)"/);
    assert.match(body, /<line /);
  });
});
