import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildXMindExportSvg, computeXMindLayout, type XMindNodeInput } from '../src/lib/xmind-layout.ts';

const SAMPLE_TREE: XMindNodeInput = {
  id: 'root',
  label: 'Lộ Trình TOEIC',
  sublabel: '300 → 950+',
  children: [
    {
      id: 't1',
      label: 'Chặng 1 · Nền tảng',
      children: [
        { id: 'b1', label: 'ETS TOEIC 2019 LC', sublabel: '10 đề' },
        { id: 'b2', label: 'ETS TOEIC 2020 RC', sublabel: '10 đề' },
      ],
    },
    {
      id: 't2',
      label: 'Chặng 2 · Tăng tốc',
      children: [
        { id: 'b3', label: 'ETS TOEIC 2022 LC' },
        { id: 'b4', label: 'YBM Vol 1 RC' },
        { id: 'b5', label: 'YBM Vol 2 LC' },
      ],
    },
    {
      id: 't3',
      label: 'Chặng 3 · Bứt phá',
      children: [{ id: 'b6', label: 'ETS TOEIC 2024 RC' }],
    },
    {
      id: 't4',
      label: 'Chặng 4 · Đỉnh cao',
      children: [{ id: 'b7', label: 'ETS TOEIC 2026 LC' }],
    },
  ],
};

describe('XMind Canvas Layout Engine', () => {
  it('splits main branches across BOTH left and right sides in balanced mode with zero overlapping nodes', () => {
    const res = computeXMindLayout(SAMPLE_TREE, 'balanced');
    const leftCount = res.nodes.filter((n) => n.depth === 1 && n.side === 'left').length;
    const rightCount = res.nodes.filter((n) => n.depth === 1 && n.side === 'right').length;
    assert.ok(leftCount >= 1 && rightCount >= 1, 'Expected balanced left & right main branches');
    assert.equal(res.edges.length, res.nodes.length - 1);

    // Assert zero bounding-box collisions between any pair of nodes
    for (let i = 0; i < res.nodes.length; i++) {
      for (let j = i + 1; j < res.nodes.length; j++) {
        const a = res.nodes[i];
        const b = res.nodes[j];
        const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
        const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
        assert.equal(overlapX && overlapY, false, `Nodes ${a.id} and ${b.id} overlapped!`);
      }
    }
  });

  it('places all branches on right side in logic-right mode and respects collapsed branches', () => {
    const res = computeXMindLayout(SAMPLE_TREE, 'logic-right', { t2: true });
    assert.equal(res.nodes.filter((n) => n.side === 'left').length, 0);
    assert.equal(res.nodes.some((n) => n.id === 'b3'), false);
    const t2 = res.nodes.find((n) => n.id === 't2');
    assert.ok(t2?.collapsed);
    assert.equal(t2?.totalChildren, 3);
  });

  it('exports valid standalone SVG with dotted canvas pattern and curves', () => {
    const layout = computeXMindLayout(SAMPLE_TREE, 'balanced');
    const svg = buildXMindExportSvg(layout, { dark: true });
    assert.ok(svg.startsWith('<svg '));
    assert.ok(svg.includes('pattern id="xmind-dots"'));
    assert.ok(svg.includes('ETS TOEIC 2026 LC'));
  });
});
