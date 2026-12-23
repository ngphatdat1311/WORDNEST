'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  buildXMindExportSvg,
  computeXMindLayout,
  type PositionedXMindNode,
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
}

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
  heightClassName = 'h-[560px] sm:h-[640px]',
  testId,
}: XMindCanvasProps) {
  const [layoutMode, setLayoutMode] = useState<XMindLayoutMode>(defaultLayout);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const hasAutoFittedRef = useRef(false);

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
      const nextZoom = Math.max(minZoomFloor, Math.min(smoothZoomLimit, fitScale));
      const nextX =
        nextZoom > fitScale
          ? rect.width / 2 - layout.rootCx * nextZoom
          : (rect.width - layout.width * nextZoom) / 2;
      const nextY =
        nextZoom > fitScale
          ? rect.height / 2 - layout.rootCy * nextZoom
          : (rect.height - layout.height * nextZoom) / 2;
      setZoom(Number(nextZoom.toFixed(3)));
      setPan({ x: Math.round(nextX), y: Math.round(nextY) });
    },
    [layout.width, layout.height, layout.rootCx, layout.rootCy]
  );

  const centerOnRoot = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const nextZoom = 0.95;
    setZoom(nextZoom);
    setPan({
      x: Math.round(rect.width / 2 - layout.rootCx * nextZoom),
      y: Math.round(rect.height / 2 - layout.rootCy * nextZoom),
    });
  }, [layout.rootCx, layout.rootCy]);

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
      setZoom((prevZoom) => {
        const nextZoom = Math.max(0.28, Math.min(2.0, Number((prevZoom * factor).toFixed(3))));
        const ratio = nextZoom / prevZoom;
        setPan((prevPan) => ({
          x: Math.round(pointerX - (pointerX - prevPan.x) * ratio),
          y: Math.round(pointerY - (pointerY - prevPan.y) * ratio),
        }));
        return nextZoom;
      });
    },
    [isFullscreen]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-xmind-node="true"]') || target.closest('[data-xmind-ui="true"]')) {
      return;
    }
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.startX;
    const dy = e.clientY - dragOriginRef.current.startY;
    setPan({
      x: Math.round(dragOriginRef.current.panX + dx),
      y: Math.round(dragOriginRef.current.panY + dy),
    });
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  const toggleCollapse = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedMap((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const toggleAllBranches = () => {
    const mainIds = (root.children || []).map((c) => c.id);
    const anyExpanded = mainIds.some((id) => !collapsedMap[id]);
    const next: Record<string, boolean> = {};
    for (const id of mainIds) {
      next[id] = anyExpanded;
    }
    setCollapsedMap(next);
  };

  const zoomStep = (delta: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setZoom((prevZoom) => {
      const nextZoom = Math.max(0.28, Math.min(2.0, Number((prevZoom + delta).toFixed(2))));
      const ratio = nextZoom / prevZoom;
      setPan((prevPan) => ({
        x: Math.round(cx - (cx - prevPan.x) * ratio),
        y: Math.round(cy - (cy - prevPan.y) * ratio),
      }));
      return nextZoom;
    });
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
    const svg = buildXMindExportSvg(layout, { dark: isDarkTheme() });
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = layout.width * scale;
      canvas.height = layout.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${exportFilename}.png`;
        a.click();
        onToast?.('Đã xuất ảnh sơ đồ XMind (PNG 2x)!', 'success');
      }
      URL.revokeObjectURL(url);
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

  const badgeToneStyle = (tone?: PositionedXMindNode['badgeTone']) => {
    if (tone === 'green') return { backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' };
    if (tone === 'amber') return { backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' };
    if (tone === 'blue') return { backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' };
    return { backgroundColor: 'var(--bg2)', color: 'var(--text3)' };
  };

  const anyMainCollapsed = (root.children || []).some((c) => collapsedMap[c.id]);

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

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title="Tải ảnh PNG độ nét cao"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            PNG
          </button>

          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title="Tải file vector SVG"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title="Xuất dàn ý Markdown (.md) nhập thẳng vào XMind"
          >
            <FileText className="w-3.5 h-3.5" />
            .MD
          </button>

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
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: `${layout.width}px`,
            height: `${layout.height}px`,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
        >
          {/* SVG Organic Bézier Branches */}
          <svg
            width={layout.width}
            height={layout.height}
            className="absolute inset-0 pointer-events-none overflow-visible"
          >
            {layout.edges.map((edge) => (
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

          {/* Positioned Crisp XMind Nodes */}
          {layout.nodes.map((node) => {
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
                    onClick={(e) => toggleCollapse(node.id, e)}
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
        </div>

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
