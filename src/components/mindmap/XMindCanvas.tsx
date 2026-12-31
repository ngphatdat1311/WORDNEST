'use client';

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Download,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Scan,
  UnfoldHorizontal,
  X,
} from 'lucide-react';
import {
  buildAutoCollapsedXMindMap,
  buildXMindExportSvg,
  collectCollapsibleXMindIds,
  computeSafePngExportDimensions,
  computeXMindLayout,
  countXMindNodes,
  type PositionedXMindNode,
  type XMindEdge,
  XMIND_AUTO_COLLAPSE_THRESHOLD,
  type XMindLayoutMode,
  type XMindNodeInput,
} from '@/lib/xmind-layout';

interface XMindCanvasProps {
  root: XMindNodeInput;
  defaultLayout?: XMindLayoutMode;
  exportFilename: string;
  selectedNodeId: string | null;
  onSelectNode: (node: PositionedXMindNode | null) => void;
  toolbarLeft?: React.ReactNode;
  renderInspector?: (node: PositionedXMindNode) => React.ReactNode;
  onToast?: (msg: string, tone?: 'default' | 'success' | 'error') => void;
  heightClassName?: string;
  testId?: string;
  autoCollapseThreshold?: number;
}

function badgeToneStyle(tone?: PositionedXMindNode['badgeTone']) {
  if (tone === 'green') return { backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' };
  if (tone === 'amber') return { backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' };
  if (tone === 'blue') return { backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' };
  return { backgroundColor: 'var(--bg2)', color: 'var(--text3)' };
}

const XMindEdgesLayer = memo(function XMindEdgesLayer({
  width,
  height,
  edges,
}: {
  width: number;
  height: number;
  edges: XMindEdge[];
}) {
  return (
    <svg
      width={width}
      height={height}
      className="absolute inset-0 pointer-events-none overflow-visible"
    >
      {edges.map((edge) => (
        <path
          key={edge.id}
          d={edge.pathD}
          fill="none"
          stroke={edge.color}
          strokeWidth={edge.strokeWidth}
          strokeLinecap="round"
          strokeOpacity={edge.depth === 1 ? 0.88 : 0.52}
        />
      ))}
    </svg>
  );
});

const XMindNodesLayer = memo(function XMindNodesLayer({
  nodes,
  selectedNodeId,
  onSelectNode,
  onToggleCollapse,
}: {
  nodes: PositionedXMindNode[];
  selectedNodeId: string | null;
  onSelectNode: (node: PositionedXMindNode | null) => void;
  onToggleCollapse: (nodeId: string, e: React.MouseEvent) => void;
}) {
  return (
    <>
      {nodes.map((node) => {
        const isSelected = selectedNodeId === node.id;
        const hasChildren = node.totalChildren > 0 && node.depth > 0;
        const isLeft = node.side === 'left';

        return (
          <div
            key={node.id}
            data-xmind-node="true"
            onClick={(e) => {
              e.stopPropagation();
              onSelectNode(node);
            }}
            style={{
              position: 'absolute',
              left: `${node.x}px`,
              top: `${node.y}px`,
              width: `${node.width}px`,
              height: `${node.height}px`,
            }}
            className="group"
          >
            {node.depth === 0 ? (
              /* Central Topic (XMind Signature Hero Pill) */
              <button
                type="button"
                className="w-full h-full rounded-2xl px-5 flex flex-col items-center justify-center text-center cursor-pointer transition-transform hover:scale-[1.02]"
                style={{
                  backgroundColor: node.color,
                  color: '#FFFFFF',
                  boxShadow: isSelected
                    ? `0 0 0 3px var(--card), 0 0 0 5px ${node.color}, 0 12px 28px rgba(0,0,0,0.18)`
                    : '0 10px 26px rgba(0,0,0,0.16)',
                }}
              >
                <span className="font-serif-display font-bold text-[15px] leading-tight line-clamp-1">
                  {node.label}
                </span>
                {node.sublabel && (
                  <span className="text-[11px] opacity-85 mt-0.5 line-clamp-1">
                    {node.sublabel}
                  </span>
                )}
              </button>
            ) : node.depth === 1 ? (
              /* Main Topic (Color-coded XMind Branch Node) */
              <button
                type="button"
                className="w-full h-full rounded-xl px-3.5 flex flex-col justify-center text-left cursor-pointer border-2 transition-all hover:brightness-95"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: node.color,
                  boxShadow: isSelected
                    ? `0 0 0 2px ${node.color}55, 0 6px 16px rgba(0,0,0,0.08)`
                    : '0 3px 10px rgba(0,0,0,0.05)',
                }}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span
                    className="font-bold text-[13px] leading-tight truncate"
                    style={{ color: 'var(--text)' }}
                  >
                    {node.label}
                  </span>
                  {node.badge && (
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 text-white"
                      style={{ backgroundColor: node.color }}
                    >
                      {node.badge}
                    </span>
                  )}
                </div>
                {node.sublabel && (
                  <span
                    className="text-[11px] truncate mt-0.5"
                    style={{ color: 'var(--text3)' }}
                  >
                    {node.sublabel}
                  </span>
                )}
              </button>
            ) : (
              /* Subtopic / Leaf Node (Clean XMind Floating Pill with Colored Edge Bar) */
              <button
                type="button"
                className="w-full h-full rounded-xl border px-3 flex flex-col justify-center text-left cursor-pointer transition-all hover:shadow-md relative overflow-hidden"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: isSelected ? node.color : 'var(--border)',
                  boxShadow: isSelected
                    ? `0 0 0 2px ${node.color}44, 0 4px 12px rgba(0,0,0,0.08)`
                    : '0 1px 4px rgba(0,0,0,0.04)',
                }}
              >
                <span
                  className="absolute top-1.5 bottom-1.5 w-[3px] rounded-full"
                  style={{
                    backgroundColor: node.color,
                    left: isLeft ? undefined : '4px',
                    right: isLeft ? '4px' : undefined,
                  }}
                />
                <div
                  className={`flex items-center justify-between gap-1.5 w-full ${
                    isLeft ? 'pr-1.5' : 'pl-1.5'
                  }`}
                >
                  <span
                    className="font-semibold text-[12.5px] leading-tight truncate"
                    style={{ color: 'var(--text)' }}
                  >
                    {node.label}
                  </span>
                  {node.badge && (
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0"
                      style={badgeToneStyle(node.badgeTone)}
                    >
                      {node.badge}
                    </span>
                  )}
                </div>
                {node.sublabel && (
                  <span
                    className={`text-[11px] truncate mt-0.5 ${isLeft ? 'pr-1.5' : 'pl-1.5'}`}
                    style={{ color: 'var(--text3)' }}
                  >
                    {node.sublabel}
                  </span>
                )}
              </button>
            )}

            {/* XMind Signature Collapse/Expand Pill Badge on Outer Branch Edge */}
            {hasChildren && (
              <button
                type="button"
                data-xmind-ui="true"
                onClick={(e) => onToggleCollapse(node.id, e)}
                title={node.collapsed ? `Mở rộng ${node.totalChildren} nhánh con` : 'Thu gọn nhánh'}
                className={`absolute top-1/2 -translate-y-1/2 min-w-[20px] h-5 px-1 rounded-full text-[10px] font-bold flex items-center justify-center border shadow-xs cursor-pointer transition-opacity ${
                  node.collapsed ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                }`}
                style={{
                  left: isLeft ? '-11px' : undefined,
                  right: isLeft ? undefined : '-11px',
                  backgroundColor: node.collapsed ? node.color : 'var(--card)',
                  borderColor: node.color,
                  color: node.collapsed ? '#FFFFFF' : node.color,
                }}
              >
                {node.collapsed ? node.totalChildren : '−'}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
});

function buildMarkdownOutline(node: XMindNodeInput, depth = 0): string {
  const indent = '  '.repeat(depth);
  const prefix = depth === 0 ? '# ' : depth === 1 ? '## ' : `${indent}- `;
  const sub = node.sublabel ? ` — *${node.sublabel}*` : '';
  const badge = node.badge ? ` \`[${node.badge}]\`` : '';
  const lines = [`${prefix}${node.label}${badge}${sub}`];
  for (const ch of node.children || []) {
    lines.push(buildMarkdownOutline(ch, depth + 1));
  }
  return lines.join('\n');
}

export function XMindCanvas({
  root,
  defaultLayout = 'balanced',
  exportFilename,
  selectedNodeId,
  onSelectNode,
  toolbarLeft,
  renderInspector,
  onToast,
  heightClassName = 'h-[520px] sm:h-[calc(100dvh-260px)] min-h-[560px] max-h-[920px]',
  testId,
  autoCollapseThreshold = XMIND_AUTO_COLLAPSE_THRESHOLD,
}: XMindCanvasProps) {
  const totalNodeCount = useMemo(() => countXMindNodes(root), [root]);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuOpen]);
  const collapsibleIds = useMemo(() => collectCollapsibleXMindIds(root), [root]);
  const isLargeTree = totalNodeCount > autoCollapseThreshold;

  const [layoutMode, setLayoutMode] = useState<XMindLayoutMode>(defaultLayout);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>(() =>
    buildAutoCollapsedXMindMap(root, autoCollapseThreshold)
  );
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasLayerRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(0.92);
  const activePointersRef = useRef<Set<number>>(new Set());
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const hasAutoFittedRef = useRef(false);
  const autoCollapseKeyRef = useRef<string>(`${root.id}:${isLargeTree}`);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Auto-collapse depth 2+ branches whenever switching to a different root or crossing the large-tree threshold (>80 nodes)
  useEffect(() => {
    const nextKey = `${root.id}:${isLargeTree}`;
    if (autoCollapseKeyRef.current === nextKey) return;
    autoCollapseKeyRef.current = nextKey;
    setCollapsedMap(buildAutoCollapsedXMindMap(root, autoCollapseThreshold));
  }, [root, isLargeTree, autoCollapseThreshold]);

  const applyTransformToDom = useCallback((nextX: number, nextY: number, nextZoom: number) => {
    if (canvasLayerRef.current) {
      canvasLayerRef.current.style.transform = `translate3d(${nextX}px, ${nextY}px, 0) scale(${nextZoom})`;
    }
    if (viewportRef.current) {
      viewportRef.current.style.backgroundPosition = `${nextX}px ${nextY}px`;
    }
  }, []);

  const layout = useMemo(
    () => computeXMindLayout(root, layoutMode, collapsedMap),
    [root, layoutMode, collapsedMap]
  );

  const selectedNode = useMemo(
    () => layout.nodes.find((n) => n.id === selectedNodeId) || null,
    [layout.nodes, selectedNodeId]
  );

  const fitToViewport = useCallback(
    (smoothZoomLimit = 1.02, minZoomFloor = 0.32) => {
      const vp = viewportRef.current;
      if (!vp || layout.width <= 0 || layout.height <= 0) return;
      const rect = vp.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      const pad = 28;
      const scaleX = (rect.width - pad * 2) / layout.width;
      const scaleY = (rect.height - pad * 2) / layout.height;
      const fitScale = Math.min(scaleX, scaleY);
      const nextZoom = Number(Math.max(minZoomFloor, Math.min(smoothZoomLimit, fitScale)).toFixed(3));
      const nextX = Math.round(
        nextZoom > fitScale
          ? rect.width / 2 - layout.rootCx * nextZoom
          : (rect.width - layout.width * nextZoom) / 2
      );
      const nextY = Math.round(
        nextZoom > fitScale
          ? rect.height / 2 - layout.rootCy * nextZoom
          : (rect.height - layout.height * nextZoom) / 2
      );
      panRef.current = { x: nextX, y: nextY };
      zoomRef.current = nextZoom;
      applyTransformToDom(nextX, nextY, nextZoom);
      setZoom(nextZoom);
      setPan({ x: nextX, y: nextY });
    },
    [layout.width, layout.height, layout.rootCx, layout.rootCy, applyTransformToDom]
  );

  const centerOnRoot = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const nextZoom = 0.95;
    const nextX = Math.round(rect.width / 2 - layout.rootCx * nextZoom);
    const nextY = Math.round(rect.height / 2 - layout.rootCy * nextZoom);
    panRef.current = { x: nextX, y: nextY };
    zoomRef.current = nextZoom;
    applyTransformToDom(nextX, nextY, nextZoom);
    setZoom(nextZoom);
    setPan({ x: nextX, y: nextY });
  }, [layout.rootCx, layout.rootCy, applyTransformToDom]);

  // Fit automatically on mount, layout switch, root change, or fullscreen toggle
  useEffect(() => {
    hasAutoFittedRef.current = false;
  }, [root.id, layoutMode, isFullscreen]);

  useEffect(() => {
    if (hasAutoFittedRef.current) return;
    const raf = requestAnimationFrame(() => {
      // Keep initial view comfortably readable (>=74% zoom, centered on Central Topic) on large maps
      fitToViewport(1.0, 0.74);
      hasAutoFittedRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
  }, [fitToViewport]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Zoom around pointer on Ctrl/Cmd+Wheel (regular wheel scrolls page smoothly unless fullscreen)
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!e.ctrlKey && !e.metaKey && !isFullscreen) return;
      e.preventDefault();
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      const prevZoom = zoomRef.current;
      const nextZoom = Math.max(0.28, Math.min(2.0, Number((prevZoom * factor).toFixed(3))));
      const ratio = nextZoom / prevZoom;
      const nextX = Math.round(pointerX - (pointerX - panRef.current.x) * ratio);
      const nextY = Math.round(pointerY - (pointerY - panRef.current.y) * ratio);
      panRef.current = { x: nextX, y: nextY };
      zoomRef.current = nextZoom;
      applyTransformToDom(nextX, nextY, nextZoom);
      setZoom(nextZoom);
      setPan({ x: nextX, y: nextY });
    },
    [isFullscreen, applyTransformToDom]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.add(e.pointerId);

    // Multi-touch guard (T6-13): cancel pan immediately when >= 2 fingers touch or non-primary pointer fires
    if (activePointersRef.current.size >= 2 || !e.isPrimary) {
      if (dragOriginRef.current) {
        dragOriginRef.current = null;
        setIsDragging(false);
        setPan({ ...panRef.current });
      }
      return;
    }

    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-xmind-node="true"]') || target.closest('[data-xmind-ui="true"]')) {
      return;
    }
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    };
    setIsDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture edge errors on synthetic events
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      activePointersRef.current.size >= 2 ||
      !e.isPrimary ||
      !dragOriginRef.current ||
      dragOriginRef.current.pointerId !== e.pointerId
    ) {
      return;
    }
    const dx = e.clientX - dragOriginRef.current.startX;
    const dy = e.clientY - dragOriginRef.current.startY;
    const nextX = Math.round(dragOriginRef.current.panX + dx);
    const nextY = Math.round(dragOriginRef.current.panY + dy);
    panRef.current = { x: nextX, y: nextY };
    // 60fps zero-re-render pan: mutate transform directly on DOM layer, commit state on pointerup
    applyTransformToDom(nextX, nextY, zoomRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (dragOriginRef.current && dragOriginRef.current.pointerId === e.pointerId) {
      dragOriginRef.current = null;
      setIsDragging(false);
      setPan({ ...panRef.current });
    } else if (activePointersRef.current.size === 0) {
      dragOriginRef.current = null;
      setIsDragging(false);
    }
  };

  const toggleCollapse = useCallback((nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedMap((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  }, []);

  const anyCollapsibleCollapsed = useMemo(
    () => collapsibleIds.some((id) => Boolean(collapsedMap[id])),
    [collapsibleIds, collapsedMap]
  );

  const toggleAllBranches = () => {
    if (anyCollapsibleCollapsed) {
      setCollapsedMap({});
      if (isLargeTree) {
        onToast?.(
          `Đang mở rộng ${totalNodeCount} mục — nếu thấy hơi nặng trên điện thoại, bấm "Thu gọn" để mượt hơn nhé!`,
          'default'
        );
      }
    } else {
      const next: Record<string, boolean> = {};
      for (const id of collapsibleIds) {
        next[id] = true;
      }
      setCollapsedMap(next);
    }
  };

  const zoomStep = (delta: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const prevZoom = zoomRef.current;
    const nextZoom = Math.max(0.28, Math.min(2.0, Number((prevZoom + delta).toFixed(2))));
    const ratio = nextZoom / prevZoom;
    const nextX = Math.round(cx - (cx - panRef.current.x) * ratio);
    const nextY = Math.round(cy - (cy - panRef.current.y) * ratio);
    panRef.current = { x: nextX, y: nextY };
    zoomRef.current = nextZoom;
    applyTransformToDom(nextX, nextY, nextZoom);
    setZoom(nextZoom);
    setPan({ x: nextX, y: nextY });
  };

  const isDarkTheme = () =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const handleExportSvg = () => {
    const svg = buildXMindExportSvg(layout, { dark: isDarkTheme() });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Đã xuất sơ đồ XMind dạng SVG sắc nét!', 'success');
  };

  const handleExportPng = () => {
    const dims = computeSafePngExportDimensions(layout.width, layout.height, 2);
    const svg = buildXMindExportSvg(layout, { dark: isDarkTheme() });
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = dims.width;
        canvas.height = dims.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          onToast?.('Không thể khởi tạo khung vẽ PNG — hãy thử xuất file SVG!', 'error');
          return;
        }
        ctx.setTransform(dims.scale, 0, 0, dims.scale, 0, 0);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        const triggerDownload = (href: string, revokeAfter = false) => {
          const a = document.createElement('a');
          a.href = href;
          a.download = `${exportFilename}.png`;
          a.click();
          if (revokeAfter) {
            setTimeout(() => URL.revokeObjectURL(href), 1500);
          }
          onToast?.(
            dims.downscaled
              ? `Đã xuất ảnh sơ đồ XMind (PNG tự tối ưu ${dims.width}×${dims.height}px)!`
              : 'Đã xuất ảnh sơ đồ XMind (PNG 2x)!',
            'success'
          );
        };

        if (typeof canvas.toBlob === 'function') {
          canvas.toBlob((blob) => {
            if (!blob || blob.size === 0) {
              onToast?.(
                'Không thể xuất PNG vì sơ đồ vượt giới hạn bộ nhớ trình duyệt — hãy thu gọn nhánh hoặc xuất SVG!',
                'error'
              );
              return;
            }
            const pngObjectUrl = URL.createObjectURL(blob);
            triggerDownload(pngObjectUrl, true);
          }, 'image/png');
        } else {
          const pngUrl = canvas.toDataURL('image/png');
          if (!pngUrl || !pngUrl.startsWith('data:image/png;base64,') || pngUrl.length <= 64) {
            onToast?.('Xuất PNG thất bại — hãy thử thu gọn nhánh hoặc xuất file SVG!', 'error');
            return;
          }
          triggerDownload(pngUrl, false);
        }
      } catch {
        URL.revokeObjectURL(url);
        onToast?.('Xuất PNG thất bại — hãy thử thu gọn nhánh hoặc xuất file SVG!', 'error');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      onToast?.('Không thể xuất PNG — thử xuất file SVG nhé!', 'error');
    };
    img.src = url;
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownOutline(root);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Đã xuất dàn ý sơ đồ (.md) — có thể mở bằng XMind/Obsidian!', 'success');
  };

  const anyMainCollapsed = anyCollapsibleCollapsed;
  const showLargeExpandedBanner = isLargeTree && layout.nodes.length > autoCollapseThreshold;

  const shellClass = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col p-3 sm:p-4'
    : 'rounded-2xl border overflow-hidden flex flex-col';

  return (
    <div
      data-testid={testId}
      className={shellClass}
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Top XMind Toolbar */}
      <div
        className="px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {toolbarLeft}

          {/* Layout Switcher: Balanced Radial vs Logic Tree */}
          <div
            className="inline-flex rounded-xl p-0.5 border text-xs"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setLayoutMode('balanced')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: layoutMode === 'balanced' ? 'var(--card)' : 'transparent',
                color: layoutMode === 'balanced' ? 'var(--accent-text)' : 'var(--text3)',
                boxShadow: layoutMode === 'balanced' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
              title="Sơ đồ tư duy cân bằng 2 nhánh Trái & Phải chuẩn XMind"
            >
              <Network className="w-3.5 h-3.5" />
              Cân bằng
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('logic-right')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: layoutMode === 'logic-right' ? 'var(--card)' : 'transparent',
                color: layoutMode === 'logic-right' ? 'var(--accent-text)' : 'var(--text3)',
                boxShadow: layoutMode === 'logic-right' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
              title="Sơ đồ cây logic từ Trái sang Phải"
            >
              <GitBranch className="w-3.5 h-3.5" />
              Cây logic
            </button>
          </div>
        </div>

        {/* Right Export & View Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={toggleAllBranches}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title={anyMainCollapsed ? 'Mở rộng tất cả nhánh' : 'Thu gọn các nhánh chính'}
          >
            <UnfoldHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{anyMainCollapsed ? 'Mở rộng hết' : 'Thu gọn'}</span>
          </button>

          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: exportMenuOpen ? 'var(--accent-soft)' : 'var(--bg)',
                borderColor: exportMenuOpen ? 'var(--accent)' : 'var(--border)',
                color: exportMenuOpen ? 'var(--accent-text)' : 'var(--text2)',
              }}
              title="Xuất sơ đồ tư duy (PNG, SVG, Markdown)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>
            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-44 rounded-xl border p-1 shadow-lg z-30 space-y-0.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleExportPng();
                  }}
                  className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 text-left cursor-pointer hover:opacity-85"
                  style={{ color: 'var(--text)' }}
                >
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <span>Tải ảnh PNG</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleExportSvg();
                  }}
                  className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 text-left cursor-pointer hover:opacity-85"
                  style={{ color: 'var(--text)' }}
                >
                  <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <span>Tải vector SVG</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleExportMarkdown();
                  }}
                  className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 text-left cursor-pointer hover:opacity-85"
                  style={{ color: 'var(--text)' }}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <span>Xuất dàn ý .MD</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: isFullscreen ? 'var(--accent)' : 'var(--bg)',
              borderColor: isFullscreen ? 'var(--accent)' : 'var(--border)',
              color: isFullscreen ? '#fff' : 'var(--text)',
            }}
            title={isFullscreen ? 'Thu nhỏ (Esc)' : 'Mở toàn màn hình như XMind Web'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isFullscreen ? 'Đóng' : 'Toàn màn hình'}</span>
          </button>
        </div>
      </div>

      {/* Infinite Dotted Interactive Canvas */}
      <div
        ref={viewportRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        className={`relative overflow-hidden select-none touch-none ${
          isFullscreen ? 'flex-1 rounded-b-2xl' : heightClassName
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          backgroundColor: 'var(--bg)',
          backgroundImage:
            'radial-gradient(circle, var(--border) 1.2px, transparent 1.2px)',
          backgroundSize: `${Math.max(14, Math.round(22 * zoom))}px ${Math.max(14, Math.round(22 * zoom))}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* Transformed Infinite Layer */}
        <div
          ref={canvasLayerRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: `${layout.width}px`,
            height: `${layout.height}px`,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: '0 0',
            willChange: isDragging ? 'transform' : undefined,
          }}
        >
          {/* SVG Organic Bézier Branches (memoized) */}
          <XMindEdgesLayer width={layout.width} height={layout.height} edges={layout.edges} />

          {/* Positioned Crisp XMind Nodes (memoized) */}
          <XMindNodesLayer
            nodes={layout.nodes}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
            onToggleCollapse={toggleCollapse}
          />
        </div>

        {/* Gentle large-tree warning badge when expanding >80 nodes */}
        {showLargeExpandedBanner && (
          <div
            data-xmind-ui="true"
            className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-medium shadow-sm"
            style={{
              backgroundColor: 'var(--amber-soft)',
              borderColor: 'var(--border)',
              color: 'var(--amber-text)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Đang hiển thị {layout.nodes.length}/{totalNodeCount} nhánh
            </span>
            <button
              type="button"
              onClick={toggleAllBranches}
              className="underline font-bold ml-1 cursor-pointer"
            >
              Thu gọn
            </button>
          </div>
        )}

        {/* Floating Subtle Hint (Top-Left) */}
        <div
          data-xmind-ui="true"
          className="absolute top-3 left-3 px-2.5 py-1 rounded-lg border text-[11px] pointer-events-none hidden sm:block"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--text3)',
            opacity: 0.9,
          }}
        >
          Kéo nền để di chuyển · Ctrl + cuộn để phóng to · Bấm nút tròn ở cạnh nhánh để thu/mở
        </div>

        {/* Floating Selected Node Inspector Card (Bottom-Left) */}
        {selectedNode && renderInspector && (
          <div
            data-xmind-ui="true"
            className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[360px] max-w-[calc(100%-24px)] rounded-2xl border p-3.5 shadow-xl z-20"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => onSelectNode(null)}
              aria-label="Đóng chi tiết"
              className="absolute top-2.5 right-2.5 p-1 rounded-lg cursor-pointer hover:opacity-80"
              style={{ color: 'var(--text3)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
            {renderInspector(selectedNode)}
          </div>
        )}

        {/* Floating XMind Bottom-Right Zoom & Fit Controls */}
        <div
          data-xmind-ui="true"
          className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-0.5 rounded-xl border p-1 shadow-md"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => zoomStep(-0.15)}
            aria-label="Thu nhỏ"
            title="Thu nhỏ"
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text2)' }}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            className="text-[11px] font-semibold px-1.5 tabular-nums min-w-[42px] text-center"
            style={{ color: 'var(--text)' }}
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomStep(0.15)}
            aria-label="Phóng to"
            title="Phóng to"
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text2)' }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--border)' }} />
          <button
            type="button"
            onClick={() => fitToViewport(1.0)}
            aria-label="Vừa khung hình"
            title="Thu vừa toàn bộ sơ đồ"
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text2)' }}
          >
            <Scan className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={centerOnRoot}
            aria-label="Về chủ đề trung tâm"
            title="Về chủ đề trung tâm (100%)"
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
