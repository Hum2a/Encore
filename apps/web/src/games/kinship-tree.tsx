import type { KinshipPlayState } from '@encore/game-kinship';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  buildKinshipTree,
  layoutKinshipTree,
  type KinshipTreeNode,
  type TreeOrientation,
} from './kinship-tree-layout';
import './kinship-tree.css';

interface KinshipSvgTreeProps {
  state: KinshipPlayState;
}

export function KinshipSvgTree({ state }: KinshipSvgTreeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const idPrefix = useId();
  const [orientation, setOrientation] = useState<TreeOrientation>('vertical');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Pan & Zoom state
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const treeRoot = useMemo(() => buildKinshipTree(state), [state]);
  const layout = useMemo(
    () => layoutKinshipTree(treeRoot, orientation),
    [treeRoot, orientation],
  );

  // Fit to screen helper
  const fitView = useCallback(() => {
    if (!containerRef.current || !layout.width || !layout.height) return;
    const rect = containerRef.current.getBoundingClientRect();
    const availableWidth = rect.width || 600;
    const availableHeight = rect.height || 450;

    const scaleX = (availableWidth - 32) / layout.width;
    const scaleY = (availableHeight - 32) / layout.height;
    const targetScale = Math.min(1.2, Math.max(0.45, Math.min(scaleX, scaleY)));

    const scaledWidth = layout.width * targetScale;
    const scaledHeight = layout.height * targetScale;

    setPan({
      x: (availableWidth - scaledWidth) / 2,
      y: Math.max(16, (availableHeight - scaledHeight) / 2),
    });
    setScale(targetScale);
  }, [layout.width, layout.height]);

  // Center on mystery animal or target leaf
  const focusTarget = useCallback(() => {
    if (!containerRef.current) return;
    const targetNode =
      layout.nodes.find((n) => n.isMystery || n.isTarget) ||
      layout.nodes[layout.nodes.length - 1];
    if (!targetNode) return;

    const rect = containerRef.current.getBoundingClientRect();
    const availableWidth = rect.width || 600;
    const availableHeight = rect.height || 450;

    const nodeCenterX = targetNode.x + targetNode.width / 2;
    const nodeCenterY = targetNode.y + targetNode.height / 2;

    const targetScale = Math.max(0.85, scale);
    setScale(targetScale);
    setPan({
      x: availableWidth / 2 - nodeCenterX * targetScale,
      y: availableHeight / 2 - nodeCenterY * targetScale,
    });
    setSelectedNodeId(targetNode.id);
  }, [layout.nodes, scale]);

  // Auto-fit on initial render or major tree size change
  useEffect(() => {
    fitView();
  }, [fitView]);

  // Mouse / pointer drag handlers for pan
  const onPointerDown = (e: React.PointerEvent) => {
    // Only drag with primary button
    if (e.button !== 0) return;
    // Don't drag if clicking a toolbar button
    if ((e.target as HTMLElement).closest('button')) return;

    setIsDragging(true);
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPan({
      x: dragStart.current.panX + dx,
      y: dragStart.current.panY + dy,
    });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Pointer capture release safety
      }
    }
  };

  // Wheel zoom centered on cursor
  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
    const newScale = Math.min(2.5, Math.max(0.35, scale * zoomFactor));

    // Keep point under cursor stable: (cursor - pan) / scale = constant
    const newPanX = cursorX - (cursorX - pan.x) * (newScale / scale);
    const newPanY = cursorY - (cursorY - pan.y) * (newScale / scale);

    setScale(newScale);
    setPan({ x: newPanX, y: newPanY });
  };

  // Keyboard navigation for canvas
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setScale((s) => Math.min(2.5, s * 1.2));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setScale((s) => Math.max(0.35, s * 0.83));
    } else if (e.key === '0') {
      e.preventDefault();
      fitView();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPan((p) => ({ ...p, x: p.x + 40 }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPan((p) => ({ ...p, x: p.x - 40 }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPan((p) => ({ ...p, y: p.y + 40 }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPan((p) => ({ ...p, y: p.y - 40 }));
    }
  };

  // Accessible fallback branch generator for screen readers
  function accessibleBranch(node: KinshipTreeNode): React.ReactNode {
    return (
      <li key={node.id}>
        <span>
          <strong>{node.commonName || node.name}</strong>
          {node.scientificName && <em> ({node.scientificName})</em>}
          <span> - {node.rank}</span>
          {node.shared && <span> (shared ancestry)</span>}
          {node.guessed && <span> (guess #{node.guessIndex})</span>}
          {node.isMystery && <span> (mystery animal)</span>}
        </span>
        {node.children.length > 0 && <ul>{node.children.map(accessibleBranch)}</ul>}
      </li>
    );
  }

  return (
    <div
      className="kinship-tree encore-focus-ring"
      role="region"
      aria-label="Revealed classification tree"
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {/* Interactive Toolbar */}
      <div className="kinship-tree-toolbar" role="toolbar" aria-label="Tree view controls">
        <div className="kinship-tree-toolbar-group">
          <button
            type="button"
            className="kinship-tree-btn encore-focus-ring"
            onClick={() => setScale((s) => Math.min(2.5, s * 1.25))}
            aria-label="Zoom in"
            title="Zoom in (+)"
          >
            +
          </button>
          <button
            type="button"
            className="kinship-tree-btn encore-focus-ring"
            onClick={() => setScale((s) => Math.max(0.35, s * 0.8))}
            aria-label="Zoom out"
            title="Zoom out (-)"
          >
            -
          </button>
          <button
            type="button"
            className="kinship-tree-btn encore-focus-ring"
            onClick={fitView}
            aria-label="Reset and fit view"
            title="Fit to view (0)"
          >
            Fit view
          </button>
          <button
            type="button"
            className="kinship-tree-btn encore-focus-ring"
            onClick={focusTarget}
            aria-label="Center on mystery target"
            title="Center on target"
          >
            Focus target
          </button>
        </div>

        <div className="kinship-tree-toolbar-group">
          <button
            type="button"
            className="kinship-tree-btn kinship-tree-btn--toggle encore-focus-ring"
            onClick={() =>
              setOrientation((o) => (o === 'vertical' ? 'horizontal' : 'vertical'))
            }
            aria-label={`Switch to ${orientation === 'vertical' ? 'horizontal' : 'vertical'} orientation`}
            title="Toggle orientation"
          >
            {orientation === 'vertical' ? 'Top-down' : 'Left-to-right'}
          </button>
        </div>
      </div>

      {/* SVG Canvas Area */}
      <div
        ref={containerRef}
        className={`kinship-tree-canvas-container${isDragging ? ' kinship-tree--dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <svg
          className="kinship-tree-svg"
          width="100%"
          height="100%"
          aria-hidden="true"
        >
          <defs>
            {/* Subtle editorial dot-grid pattern */}
            <pattern
              id={`${idPrefix}-grid`}
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="12" cy="12" r="1" fill="var(--encore-border)" opacity="0.6" />
            </pattern>

            {/* Gradient for shared evolutionary ancestry branches */}
            <linearGradient
              id={`${idPrefix}-shared-grad`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="var(--encore-accent)" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>

            {/* Card elevated drop shadow */}
            <filter id={`${idPrefix}-card-shadow`} x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="3"
                floodColor="#0f1219"
                floodOpacity="0.08"
              />
              <feDropShadow
                dx="0"
                dy="6"
                stdDeviation="8"
                floodColor="#0f1219"
                floodOpacity="0.04"
              />
            </filter>

            {/* Mystery pulse glow */}
            <filter id={`${idPrefix}-mystery-glow`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="4"
                floodColor="var(--encore-accent)"
                floodOpacity="0.35"
              />
            </filter>
          </defs>

          {/* Background dot grid */}
          <rect width="100%" height="100%" fill={`url(#${idPrefix}-grid)`} />

          {/* Scalable & Pannable Tree Graph Group */}
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
            {/* 1. Branch Connectors */}
            <g className="kinship-connectors-layer">
              {layout.connectors.map((c) => (
                <g key={c.id}>
                  <path
                    d={c.path}
                    className={`kinship-branch kinship-branch--${c.type}`}
                    fill="none"
                    stroke={
                      c.type === 'shared'
                        ? `url(#${idPrefix}-shared-grad)`
                        : c.type === 'mystery'
                          ? 'var(--encore-accent)'
                          : 'var(--encore-border)'
                    }
                    strokeWidth={c.type === 'shared' ? 3 : c.type === 'mystery' ? 2.5 : 2}
                    strokeDasharray={c.type === 'mystery' ? '6 4' : undefined}
                    strokeLinecap="round"
                  />
                  {/* Divergence junction marker */}
                  {c.type === 'shared' && (
                    <circle
                      cx={c.startX}
                      cy={c.startY}
                      r="3.5"
                      fill="var(--encore-accent)"
                      stroke="var(--encore-surface)"
                      strokeWidth="1.5"
                    />
                  )}
                </g>
              ))}
            </g>

            {/* 2. Taxon & Species Nodes */}
            <g className="kinship-nodes-layer">
              {layout.nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isSpecies = node.rank === 'species';

                let cardClass = 'kinship-node-card';
                if (node.isMystery) cardClass += ' kinship-node-card--mystery';
                else if (node.isTarget) cardClass += ' kinship-node-card--target';
                else if (node.shared) cardClass += ' kinship-node-card--shared';
                else if (node.guessed) cardClass += ' kinship-node-card--guessed';

                if (isSelected) cardClass += ' kinship-node-card--selected';

                return (
                  <g
                    key={node.id}
                    className={`kinship-tree-node ${cardClass}`}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    tabIndex={-1}
                  >
                    {/* Background card container */}
                    <rect
                      width={node.width}
                      height={node.height}
                      rx="12"
                      className="kinship-card-bg"
                      filter={
                        node.isMystery
                          ? `url(#${idPrefix}-mystery-glow)`
                          : `url(#${idPrefix}-card-shadow)`
                      }
                    />

                    {/* Rank Pill Badge */}
                    <g transform="translate(10, 8)">
                      <rect
                        width={node.isMystery ? 52 : Math.max(38, node.rank.length * 7 + 10)}
                        height="16"
                        rx="4"
                        className={`kinship-rank-badge kinship-rank-badge--${node.rank}`}
                      />
                      <text
                        x={node.isMystery ? 26 : Math.max(38, node.rank.length * 7 + 10) / 2}
                        y="11.5"
                        textAnchor="middle"
                        className="kinship-rank-text"
                      >
                        {node.isMystery ? 'TARGET' : node.rank.toUpperCase()}
                      </text>
                    </g>

                    {/* Status Pill (Shared, Guess #N, Target) */}
                    {node.shared && !node.isMystery && !node.isTarget && (
                      <g transform={`translate(${node.width - 56}, 8)`}>
                        <rect
                          width="46"
                          height="16"
                          rx="4"
                          className="kinship-status-badge kinship-status-badge--shared"
                        />
                        <text
                          x="23"
                          y="11.5"
                          textAnchor="middle"
                          className="kinship-status-text"
                        >
                          SHARED
                        </text>
                      </g>
                    )}

                    {node.guessed && (
                      <g transform={`translate(${node.width - 64}, 8)`}>
                        <rect
                          width="54"
                          height="16"
                          rx="4"
                          className="kinship-status-badge kinship-status-badge--guessed"
                        />
                        <text
                          x="27"
                          y="11.5"
                          textAnchor="middle"
                          className="kinship-status-text"
                        >
                          GUESS #{node.guessIndex}
                        </text>
                      </g>
                    )}

                    {node.isTarget && (
                      <g transform={`translate(${node.width - 56}, 8)`}>
                        <rect
                          width="46"
                          height="16"
                          rx="4"
                          className="kinship-status-badge kinship-status-badge--target"
                        />
                        <text
                          x="23"
                          y="11.5"
                          textAnchor="middle"
                          className="kinship-status-text"
                        >
                          FOUND
                        </text>
                      </g>
                    )}

                    {/* Node Typography */}
                    {isSpecies ? (
                      <>
                        <text
                          x="10"
                          y="37"
                          className="kinship-node-title kinship-node-title--species"
                        >
                          {node.commonName || node.name}
                        </text>
                        {node.scientificName && (
                          <text x="10" y="52" className="kinship-node-scientific">
                            {node.scientificName}
                          </text>
                        )}
                      </>
                    ) : (
                      <text
                        x="10"
                        y="39"
                        className="kinship-node-title kinship-node-title--taxon"
                      >
                        {node.name}
                      </text>
                    )}

                    {/* Mystery Target Icon Emblem */}
                    {node.isMystery && (
                      <circle
                        cx={node.width - 20}
                        cy="36"
                        r="10"
                        className="kinship-mystery-emblem"
                      />
                    )}
                    {node.isMystery && (
                      <text
                        x={node.width - 20}
                        y="40"
                        textAnchor="middle"
                        className="kinship-mystery-emblem-text"
                      >
                        ?
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
      </div>

      {/* Screen-reader accessible semantic hierarchy list */}
      <div className="sr-only" aria-live="polite">
        <h4>Revealed Animal Classification Tree</h4>
        {treeRoot && <ul>{accessibleBranch(treeRoot)}</ul>}
      </div>
    </div>
  );
}
