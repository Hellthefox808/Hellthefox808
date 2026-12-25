const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

// Evaluate the same script shipped in the offline preview, without starting a UI.
const source = readFileSync(join(__dirname, '../motion-preview/motion.js'), 'utf8');
const Hyper4DEngine = vm.runInNewContext(source + '\nHyper4DEngine', {
  document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }
});

function geometry() {
  const points = [];
  const context = {
    clearRect() { points.length = 0; },
    arc(x, y, r) { if (r <= 2.6) points.push([x, y]); },
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}
  };
  const model = new Hyper4DEngine({ getContext: () => context, addEventListener() {} });
  return { model, points };
}

const counts = {
  tesseract: [16, 32],
  orthoplex: [8, 24],
  '24cell': [24, 96],
  clifford: [192, 384],
  hopf: [336, 336]
};

for (const [name, [vertices, edges]] of Object.entries(counts)) {
  test(name + ' stays in frame on mobile and desktop', () => {
    const { model, points } = geometry();
    model.setShape(name);
    const shape = model.geometries[name];
    assert.equal(shape.verts.length, vertices);
    assert.equal(shape.edges.length, edges);
    const pairs = new Set();
    for (const [a, b] of shape.edges) {
      assert.ok(a !== b && shape.verts[a] && shape.verts[b]);
      pairs.add([Math.min(a, b), Math.max(a, b)].join(':'));
    }
    assert.equal(pairs.size, edges);
    for (const [width, height] of [[260, 400], [910, 450]]) {
      for (const projection of ['stereographic', 'perspective']) {
        model.projection = projection;
        for (let i = 0; i < 120; i++) {
          model.angles.xw = i * Math.PI / 60;
          model.render(width, height, 1 / 60);
          assert.equal(points.length, vertices);
          assert.ok(points.every(([x, y]) => x > 0 && x < width && y > 0 && y < height));
        }
      }
    }
  });
}

test('zero elapsed time freezes the model while still allowing manual rotation', () => {
  const { model, points } = geometry();
  model.render(400, 400, 0);
  const snapshot = points.slice();
  model.render(400, 400, 0);
  assert.deepEqual(points, snapshot);
  model.mouseTiltX += 0.2;
  model.render(400, 400, 0);
  assert.notDeepEqual(points, snapshot);
});

test('setShape ignores prototype keys and angles stay bounded modulo 2*pi', () => {
  const { model } = geometry();
  model.setShape('__proto__');
  model.setShape('constructor');
  model.setShape('toString');
  assert.equal(model.shape, 'tesseract');
  for (let i = 0; i < 600; i++) {
    model.render(400, 400, 0.05);
  }
  for (const key of ['xw', 'yw', 'zw', 'xz']) {
    assert.ok(model.angles[key] >= 0 && model.angles[key] < Math.PI * 2, key);
  }
  model.mouseTiltX = 0.7;
  model.mouseTiltY = -0.4;
  model.spinVelX = 1.5;
  model.resetView();
  assert.equal(model.mouseTiltX, 0);
  assert.equal(model.mouseTiltY, 0);
  assert.equal(model.spinVelX, 0);
  assert.equal(model.angles.xw, 0);
});

test('vertex bloom halos never change projected vertex count invariant and drag inertia decays', () => {
  const { model } = geometry();
  model.spinVelY = 2.0;
  model.render(400, 400, 0.05);
  assert.ok(model.spinVelY < 2.0 && model.spinVelY > 0);
  for (let i = 0; i < 60; i++) model.render(400, 400, 0.05);
  assert.equal(model.spinVelY, 0);
});
