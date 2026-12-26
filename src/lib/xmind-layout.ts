/**
 * Pure deterministic XMind-style Mind Map layout engine.
 * Supports:
 * - 'balanced': Classic XMind radial-balanced map (main branches split evenly Left & Right around Central Topic)
 * - 'logic-right': Classic XMind Logic Chart flowing Left -> Right
 */

export type XMindLayoutMode = 'balanced' | 'logic-right';

export interface XMindNodeInput {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeTone?: 'green' | 'amber' | 'blue' | 'muted';
  color?: string;
  meta?: Record<string, unknown>;
  children?: XMindNodeInput[];
}

export interface PositionedXMindNode {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeTone?: 'green' | 'amber' | 'blue' | 'muted';
  color: string;
  depth: number;
  side: 'center' | 'left' | 'right';
  x: number; // left edge in canvas px
  y: number; // top edge in canvas px
  width: number;
  height: number;
  cx: number;
  cy: number;
  parentId: string | null;
  totalChildren: number;
  collapsed: boolean;
  meta?: Record<string, unknown>;
}

export interface XMindEdge {
  id: string;
  fromId: string;
  toId: string;
  color: string;
  depth: number;
  pathD: string;
  strokeWidth: number;
}

export interface XMindLayoutResult {
  nodes: PositionedXMindNode[];
  edges: XMindEdge[];
  width: number;
  height: number;
  rootCx: number;
  rootCy: number;
}

export const XMIND_AUTO_COLLAPSE_THRESHOLD = 80;
export const XMIND_PNG_MAX_DIM = 12_000;
export const XMIND_PNG_MAX_AREA = 64_000_000;

export function countXMindNodes(root: XMindNodeInput): number {
  let total = 0;
  const stack: XMindNodeInput[] = [root];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    total += 1;
    if (cur.children && cur.children.length > 0) {
      for (let i = 0; i < cur.children.length; i++) {
        stack.push(cur.children[i]);
      }
    }
  }
  return total;
}

export function collectCollapsibleXMindIds(root: XMindNodeInput): string[] {
  const ids: string[] = [];
  const stack: Array<{ node: XMindNodeInput; depth: number }> = [{ node: root, depth: 0 }];
  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    const children = node.children || [];
    if (depth >= 1 && children.length > 0) {
      ids.push(node.id);
    }
    for (let i = 0; i < children.length; i++) {
      stack.push({ node: children[i], depth: depth + 1 });
    }
  }
  return ids;
}

export function buildAutoCollapsedXMindMap(
  root: XMindNodeInput,
  threshold = XMIND_AUTO_COLLAPSE_THRESHOLD
): Record<string, boolean> {
  if (countXMindNodes(root) <= threshold) return {};
  const map: Record<string, boolean> = {};
  for (const id of collectCollapsibleXMindIds(root)) {
    map[id] = true;
  }
  return map;
}

export function computeSafePngExportDimensions(
  width: number,
  height: number,
  desiredScale = 2
): { width: number; height: number; scale: number; downscaled: boolean } {
  const safeW = Number.isFinite(width) && width > 0 ? width : 1;
  const safeH = Number.isFinite(height) && height > 0 ? height : 1;
  const targetScale = Number.isFinite(desiredScale) && desiredScale > 0 ? desiredScale : 1;

  const dimScale = Math.min(XMIND_PNG_MAX_DIM / safeW, XMIND_PNG_MAX_DIM / safeH);
  const areaScale = Math.sqrt(XMIND_PNG_MAX_AREA / (safeW * safeH));
  const rawScale = Math.min(targetScale, dimScale, areaScale);
  const scale = Number(Math.max(0.05, rawScale).toFixed(4));

  const outWidth = Math.max(1, Math.min(XMIND_PNG_MAX_DIM, Math.floor(safeW * scale)));
  const outHeight = Math.max(1, Math.min(XMIND_PNG_MAX_DIM, Math.floor(safeH * scale)));

  return {
    width: outWidth,
    height: outHeight,
    scale,
    downscaled: scale < targetScale - 0.01,
  };
}

export const XMIND_BRANCH_COLORS = [
  '#2563EB', // Cobalt Blue
  '#0F766E', // Deep Teal
  '#D97706', // Warm Amber
  '#7C3AED', // Editorial Violet
  '#15803D', // Forest Green
  '#BE123C', // Crimson Rose
  '#8C6B43', // WordNest Ochre
  '#0369A1', // Ocean Slate
];

function estimateTextWidth(text: string, charPx: number): number {
  return Math.ceil(String(text || '').length * charPx);
}

function measureNodeSize(node: XMindNodeInput, depth: number): { width: number; height: number } {
  if (depth === 0) {
    const labelW = estimateTextWidth(node.label, 9.2);
    const subW = node.sublabel ? estimateTextWidth(node.sublabel, 6.8) : 0;
    const width = Math.max(200, Math.min(300, Math.max(labelW, subW) + 54));
    const height = node.sublabel ? 72 : 56;
    return { width, height };
  }
  if (depth === 1) {
    const labelW = estimateTextWidth(node.label, 8.2);
    const subW = node.sublabel ? estimateTextWidth(node.sublabel, 6.5) : 0;
    const badgeW = node.badge ? estimateTextWidth(node.badge, 6.5) + 22 : 0;
    const width = Math.max(170, Math.min(258, Math.max(labelW + badgeW, subW) + 38));
    const height = node.sublabel ? 56 : 44;
    return { width, height };
  }
  // Depth >= 2 (Subtopics & Leaf pills)
  const labelW = estimateTextWidth(node.label, 7.6);
  const subW = node.sublabel ? estimateTextWidth(node.sublabel, 6.3) : 0;
  const badgeW = node.badge ? estimateTextWidth(node.badge, 6.2) + 24 : 0;
  const width = Math.max(150, Math.min(264, Math.max(labelW + badgeW, subW) + 32));
  const height = node.sublabel ? 48 : 36;
  return { width, height };
}

interface InternalTree {
  input: XMindNodeInput;
  depth: number;
  color: string;
  width: number;
  height: number;
  collapsed: boolean;
  totalChildren: number;
  visibleChildren: InternalTree[];
  subtreeHeight: number;
}

const GAP_X_ROOT = 76;
const GAP_X_BRANCH = 54;
const GAP_Y_LEAF = 12;
const GAP_Y_MAIN = 26;
const CANVAS_PAD = 96;

function buildInternalTree(
  input: XMindNodeInput,
  depth: number,
  inheritedColor: string,
  collapsedMap: Record<string, boolean>,
  branchIndex = 0
): InternalTree {
  const color =
    depth === 0
      ? input.color || '#8C6B43'
      : depth === 1
        ? input.color || XMIND_BRANCH_COLORS[branchIndex % XMIND_BRANCH_COLORS.length]
        : input.color || inheritedColor;

  const { width, height } = measureNodeSize(input, depth);
  const rawChildren = input.children || [];
  const collapsed = depth > 0 && Boolean(collapsedMap[input.id]);
  const visibleChildren = collapsed
    ? []
    : rawChildren.map((ch, idx) =>
        buildInternalTree(ch, depth + 1, color, collapsedMap, depth === 0 ? idx : branchIndex)
      );

  const siblingGap = depth === 0 ? GAP_Y_MAIN : GAP_Y_LEAF;
  let childrenBlockH = 0;
  for (let i = 0; i < visibleChildren.length; i++) {
    childrenBlockH += visibleChildren[i].subtreeHeight;
    if (i > 0) childrenBlockH += siblingGap;
  }

  return {
    input,
    depth,
    color,
    width,
    height,
    collapsed,
    totalChildren: rawChildren.length,
    visibleChildren,
    subtreeHeight: Math.max(height, childrenBlockH),
  };
}

function computeSideStackHeight(trees: InternalTree[]): number {
  if (trees.length === 0) return 0;
  return trees.reduce((acc, t, idx) => acc + t.subtreeHeight + (idx > 0 ? GAP_Y_MAIN : 0), 0);
}

function makeOrganicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  side: 'left' | 'right'
): string {
  const dx = Math.abs(x2 - x1);
  const c1x = side === 'right' ? x1 + dx * 0.48 : x1 - dx * 0.48;
  const c2x = side === 'right' ? x2 - dx * 0.42 : x2 + dx * 0.42;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${y1.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function computeXMindLayout(
  rootInput: XMindNodeInput,
  mode: XMindLayoutMode,
  collapsedMap: Record<string, boolean> = {}
): XMindLayoutResult {
  const rootTree = buildInternalTree(rootInput, 0, rootInput.color || '#8C6B43', collapsedMap);
  const mainBranches = rootTree.visibleChildren;

  // Distribute main branches across Left and Right (weight-balanced by subtreeHeight for XMind symmetry!)
  const rightBranches: InternalTree[] = [];
  const leftBranches: InternalTree[] = [];

  if (mode === 'logic-right' || mainBranches.length <= 1) {
    rightBranches.push(...mainBranches);
  } else {
    // Largest-first balanced 2-partition so Left & Right stacks have nearly identical height,
    // then restore original top-to-bottom order on each side (XMind symmetric aesthetic!)
    const indexed = mainBranches.map((branch, originalIndex) => ({ branch, originalIndex }));
    const byHeightDesc = [...indexed].sort((a, b) => b.branch.subtreeHeight - a.branch.subtreeHeight);
    let rightWeight = 0;
    let leftWeight = 0;
    const rightPicked: typeof indexed = [];
    const leftPicked: typeof indexed = [];
    for (const entry of byHeightDesc) {
      if (rightWeight <= leftWeight) {
        rightPicked.push(entry);
        rightWeight += entry.branch.subtreeHeight + GAP_Y_MAIN;
      } else {
        leftPicked.push(entry);
        leftWeight += entry.branch.subtreeHeight + GAP_Y_MAIN;
      }
    }
    rightPicked.sort((a, b) => a.originalIndex - b.originalIndex);
    leftPicked.sort((a, b) => a.originalIndex - b.originalIndex);
    rightBranches.push(...rightPicked.map((x) => x.branch));
    leftBranches.push(...leftPicked.map((x) => x.branch));
  }

  const rawNodes: PositionedXMindNode[] = [];
  const rawEdges: XMindEdge[] = [];

  // Place root initially at (0, 0) center, then normalize all coords into positive canvas space
  const rootNode: PositionedXMindNode = {
    id: rootTree.input.id,
    label: rootTree.input.label,
    sublabel: rootTree.input.sublabel,
    badge: rootTree.input.badge,
    badgeTone: rootTree.input.badgeTone,
    color: rootTree.color,
    depth: 0,
    side: 'center',
    x: -rootTree.width / 2,
    y: -rootTree.height / 2,
    width: rootTree.width,
    height: rootTree.height,
    cx: 0,
    cy: 0,
    parentId: null,
    totalChildren: rootTree.totalChildren,
    collapsed: false,
    meta: rootTree.input.meta,
  };
  rawNodes.push(rootNode);

  const placeSubtree = (
    tree: InternalTree,
    parent: PositionedXMindNode,
    side: 'left' | 'right',
    slotTopY: number
  ) => {
    const gapX = tree.depth === 1 ? GAP_X_ROOT : GAP_X_BRANCH;
    const x =
      side === 'right'
        ? parent.x + parent.width + gapX
        : parent.x - gapX - tree.width;
    const cy = slotTopY + tree.subtreeHeight / 2;
    const y = cy - tree.height / 2;

    const node: PositionedXMindNode = {
      id: tree.input.id,
      label: tree.input.label,
      sublabel: tree.input.sublabel,
      badge: tree.input.badge,
      badgeTone: tree.input.badgeTone,
      color: tree.color,
      depth: tree.depth,
      side,
      x,
      y,
      width: tree.width,
      height: tree.height,
      cx: x + tree.width / 2,
      cy,
      parentId: parent.id,
      totalChildren: tree.totalChildren,
      collapsed: tree.collapsed,
      meta: tree.input.meta,
    };
    rawNodes.push(node);

    // Connect parent anchor -> child anchor with organic XMind curve
    const fromX =
      parent.depth === 0
        ? side === 'right'
          ? parent.x + parent.width - 4
          : parent.x + 4
        : side === 'right'
          ? parent.x + parent.width
          : parent.x;
    const fromY = parent.cy;
    const toX = side === 'right' ? node.x : node.x + node.width;
    const toY = node.cy;

    rawEdges.push({
      id: `edge_${parent.id}_${node.id}`,
      fromId: parent.id,
      toId: node.id,
      color: node.color,
      depth: node.depth,
      pathD: makeOrganicBezier(fromX, fromY, toX, toY, side),
      strokeWidth: node.depth === 1 ? 3.2 : 1.9,
    });

    if (tree.visibleChildren.length > 0) {
      const childrenTotalH = tree.visibleChildren.reduce(
        (acc, ch, i) => acc + ch.subtreeHeight + (i > 0 ? GAP_Y_LEAF : 0),
        0
      );
      let cursorY = cy - childrenTotalH / 2;
      for (const child of tree.visibleChildren) {
        placeSubtree(child, node, side, cursorY);
        cursorY += child.subtreeHeight + GAP_Y_LEAF;
      }
    }
  };

  const rightTotalH = computeSideStackHeight(rightBranches);
  let rCursor = -rightTotalH / 2;
  for (const b of rightBranches) {
    placeSubtree(b, rootNode, 'right', rCursor);
    rCursor += b.subtreeHeight + GAP_Y_MAIN;
  }

  const leftTotalH = computeSideStackHeight(leftBranches);
  let lCursor = -leftTotalH / 2;
  for (const b of leftBranches) {
    placeSubtree(b, rootNode, 'left', lCursor);
    lCursor += b.subtreeHeight + GAP_Y_MAIN;
  }

  // Normalize coordinates so everything starts at CANVAS_PAD
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of rawNodes) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }

  const shiftX = CANVAS_PAD - minX;
  const shiftY = CANVAS_PAD - minY;

  const nodes = rawNodes.map((n) => ({
    ...n,
    x: n.x + shiftX,
    y: n.y + shiftY,
    cx: n.cx + shiftX,
    cy: n.cy + shiftY,
  }));

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const edges = rawEdges.map((e) => {
    const parent = nodeById.get(e.fromId)!;
    const child = nodeById.get(e.toId)!;
    const side = child.side === 'left' ? 'left' : 'right';
    const fromX =
      parent.depth === 0
        ? side === 'right'
          ? parent.x + parent.width - 4
          : parent.x + 4
        : side === 'right'
          ? parent.x + parent.width
          : parent.x;
    const toX = side === 'right' ? child.x : child.x + child.width;
    return {
      ...e,
      pathD: makeOrganicBezier(fromX, parent.cy, toX, child.cy, side),
    };
  });

  const width = Math.ceil(maxX - minX + CANVAS_PAD * 2);
  const height = Math.ceil(maxY - minY + CANVAS_PAD * 2);
  const shiftedRoot = nodeById.get(rootNode.id)!;

  return {
    nodes,
    edges,
    width,
    height,
    rootCx: shiftedRoot.cx,
    rootCy: shiftedRoot.cy,
  };
}

function escapeXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clipText(s: string, maxChars: number): string {
  const clean = String(s || '').trim();
  return clean.length > maxChars ? `${clean.slice(0, maxChars - 1)}…` : clean;
}

/**
 * Generates a crisp standalone XMind-style SVG document from a computed layout
 * (used for both 1-click SVG download and 2x Retina PNG rasterization).
 */
export function buildXMindExportSvg(
  layout: XMindLayoutResult,
  options: { dark?: boolean } = {}
): string {
  const dark = Boolean(options.dark);
  const bg = dark ? '#181512' : '#FAF6EE';
  const dot = dark ? '#2E2822' : '#DDD3C2';
  const leafBg = dark ? '#241F1B' : '#FFFFFF';
  const leafBorder = dark ? '#3D352D' : '#E3DACB';
  const textPrimary = dark ? '#F5EFE6' : '#262019';
  const textSub = dark ? '#A89B8B' : '#6F6457';

  const edgeSvg = layout.edges
    .map(
      (e) =>
        `<path d="${e.pathD}" fill="none" stroke="${escapeXml(e.color)}" stroke-width="${e.strokeWidth}" stroke-linecap="round" stroke-opacity="${e.depth === 1 ? '0.9' : '0.55'}"/>`
    )
    .join('\n');

  const nodeSvg = layout.nodes
    .map((n) => {
      const rx = n.depth === 0 ? 18 : n.depth === 1 ? 13 : 10;
      if (n.depth === 0) {
        return `<g>
  <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${rx}" fill="${escapeXml(n.color)}"/>
  <text x="${n.cx}" y="${n.sublabel ? n.cy - 5 : n.cy + 5}" text-anchor="middle" font-size="15.5" font-weight="700" fill="#FFFFFF">${escapeXml(clipText(n.label, 34))}</text>
  ${n.sublabel ? `<text x="${n.cx}" y="${n.cy + 15}" text-anchor="middle" font-size="11.5" fill="rgba(255,255,255,0.85)">${escapeXml(clipText(n.sublabel, 42))}</text>` : ''}
</g>`;
      }
      if (n.depth === 1) {
        return `<g>
  <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${rx}" fill="${escapeXml(n.color)}" fill-opacity="${dark ? '0.24' : '0.12'}" stroke="${escapeXml(n.color)}" stroke-width="1.8"/>
  <text x="${n.x + 14}" y="${n.sublabel ? n.y + 23 : n.cy + 4.5}" font-size="13.5" font-weight="700" fill="${textPrimary}">${escapeXml(clipText(n.label, 28))}</text>
  ${n.sublabel ? `<text x="${n.x + 14}" y="${n.y + 41}" font-size="11" fill="${textSub}">${escapeXml(clipText(n.sublabel, 34))}</text>` : ''}
</g>`;
      }
      return `<g>
  <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${rx}" fill="${leafBg}" stroke="${leafBorder}" stroke-width="1.2"/>
  <rect x="${n.x}" y="${n.y + 6}" width="3.5" height="${n.height - 12}" rx="2" fill="${escapeXml(n.color)}"/>
  <text x="${n.x + 13}" y="${n.sublabel ? n.y + 19 : n.cy + 4}" font-size="12.5" font-weight="600" fill="${textPrimary}">${escapeXml(clipText(n.label, 30))}</text>
  ${n.sublabel ? `<text x="${n.x + 13}" y="${n.y + 36}" font-size="10.5" fill="${textSub}">${escapeXml(clipText(n.sublabel, 36))}</text>` : ''}
</g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
<defs>
  <pattern id="xmind-dots" width="22" height="22" patternUnits="userSpaceOnUse">
    <circle cx="2" cy="2" r="1.15" fill="${dot}"/>
  </pattern>
</defs>
<rect width="100%" height="100%" fill="${bg}"/>
<rect width="100%" height="100%" fill="url(#xmind-dots)"/>
${edgeSvg}
${nodeSvg}
</svg>`;
}
