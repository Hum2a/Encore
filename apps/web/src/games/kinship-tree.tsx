import type { KinshipPlayState } from '@encore/game-kinship';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  buildKinshipTree,
  layoutKinshipTree,
  RANK_ORDER,
  type KinshipTreeNode,
  type TreeOrientation,
} from './kinship-tree-layout';
import { fetchTaxonSummary, getLocalFallbackSummary, type TaxonSummary } from './kinship-wiki';
import './kinship-tree.css';

export interface TaxonDetailModalProps {
  node: {
    id: string;
    name: string;
    commonName?: string | undefined;
    scientificName?: string | undefined;
    rank: string;
    shared?: boolean | undefined;
    guessed?: boolean | undefined;
    isMystery?: boolean | undefined;
    isTarget?: boolean | undefined;
    guessIndex?: number | undefined;
  };
  onClose: () => void;
}

export function TaxonDetailModal({ node, onClose }: TaxonDetailModalProps) {
  const idPrefix = useId();
  const [summary, setSummary] = useState<TaxonSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  // Handle escape key to dismiss detail modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Fetch summary when inspected node changes
  useEffect(() => {
    if (node.isMystery) {
      setSummary({
        id: '__mystery__',
        title: 'Mystery Animal',
        description: 'Secret target species',
        extract:
          'This animal is hidden on the tree of life. Every guess you make reveals where your lineages diverge and which classifications you share. Keep guessing to narrow down its branch and reveal its identity!',
        source: 'local',
        rank: 'mystery',
      });
      setIsLoadingSummary(false);
      return;
    }

    let active = true;
    setIsLoadingSummary(true);

    fetchTaxonSummary({
      id: node.id,
      query: node.scientificName || node.name,
      fallbackQuery: node.commonName || node.name,
      rank: node.rank,
      scientificName: node.scientificName,
    })
      .then((data) => {
        if (active) {
          setSummary(data);
          setIsLoadingSummary(false);
        }
      })
      .catch(() => {
        if (active) {
          setSummary(
            getLocalFallbackSummary(
              node.id,
              node.rank,
              node.commonName || node.name,
              node.scientificName,
            ),
          );
          setIsLoadingSummary(false);
        }
      });

    return () => {
      active = false;
    };
  }, [node]);

  return (
    <div
      className="encore-sheet-backdrop kinship-detail-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="encore-sheet kinship-detail-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${idPrefix}-detail-title`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Rank pill badges + close button */}
        <div className="kinship-detail-header">
          <div className="kinship-detail-badge-wrap">
            <span className={`kinship-rank-badge-pill kinship-rank-badge-pill--${node.rank}`}>
              {node.isMystery ? 'TARGET' : node.rank.toUpperCase()}
            </span>
            {node.shared && !node.isMystery && !node.isTarget && (
              <span className="kinship-status-badge-pill kinship-status-badge-pill--shared">
                SHARED ANCESTRY
              </span>
            )}
            {node.guessed && (
              <span className="kinship-status-badge-pill kinship-status-badge-pill--guessed">
                GUESS #{node.guessIndex}
              </span>
            )}
            {node.isTarget && !node.isMystery && (
              <span className="kinship-status-badge-pill kinship-status-badge-pill--target">
                SOLVED TARGET
              </span>
            )}
          </div>
          <button
            type="button"
            className="kinship-detail-close-btn encore-focus-ring"
            onClick={onClose}
            aria-label="Close details popup"
          >
            ✕
          </button>
        </div>

        {/* Title & Scientific Nomenclature */}
        <div className="kinship-detail-titles">
          <h3 id={`${idPrefix}-detail-title`} className="kinship-detail-title">
            {node.commonName || node.name}
          </h3>
          {node.scientificName && (
            <p className="kinship-detail-scientific">{node.scientificName}</p>
          )}
          {summary?.description && <p className="kinship-detail-subtitle">{summary.description}</p>}
        </div>

        {/* Media / Image Container */}
        <div className="kinship-detail-media">
          {isLoadingSummary ? (
            <div
              className="kinship-detail-skeleton"
              aria-label="Loading animal image and details..."
            >
              <div className="kinship-skeleton-shimmer" />
            </div>
          ) : summary?.imageUrl ? (
            <div className="kinship-detail-image-box">
              <img
                src={summary.imageUrl}
                alt={node.commonName || node.name}
                className="kinship-detail-image"
                loading="lazy"
              />
            </div>
          ) : node.isMystery ? (
            <div className="kinship-detail-mystery-box">
              <span className="kinship-detail-mystery-icon">?</span>
              <span className="kinship-detail-mystery-sub">Identity Hidden</span>
            </div>
          ) : (
            <div className="kinship-detail-placeholder-box">
              <span className="kinship-detail-placeholder-icon">🌱</span>
              <span className="kinship-detail-placeholder-sub">Taxonomic classification</span>
            </div>
          )}
        </div>

        {/* Scientific Description Extract */}
        <div className="kinship-detail-body">
          {isLoadingSummary ? (
            <div className="kinship-detail-text-skeleton">
              <div className="kinship-skeleton-line" />
              <div className="kinship-skeleton-line kinship-skeleton-line--short" />
            </div>
          ) : (
            <p className="kinship-detail-extract">
              {summary?.extract || 'No scientific description available.'}
            </p>
          )}
        </div>

        {/* 2x2 Stats Summary Grid (matching encore-sheet__stats pattern) */}
        <div className="encore-sheet__stats kinship-detail-stats">
          <div className="encore-sheet__stat">
            <span className="encore-sheet__stat-label">Taxonomic Rank</span>
            <span className="encore-sheet__stat-value" style={{ textTransform: 'capitalize' }}>
              {node.rank}
            </span>
          </div>
          <div className="encore-sheet__stat">
            <span className="encore-sheet__stat-label">Tree Role</span>
            <span className="encore-sheet__stat-value">
              {node.isMystery
                ? 'Mystery'
                : node.isTarget
                  ? 'Target'
                  : node.guessed
                    ? `Guess #${node.guessIndex}`
                    : node.shared
                      ? 'Divergence'
                      : 'Branch'}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="kinship-detail-actions">
          {summary?.wikiUrl && !node.isMystery && (
            <a
              href={summary.wikiUrl}
              target="_blank"
              rel="noreferrer"
              className="kinship-detail-wiki-link encore-focus-ring"
            >
              Read Wikipedia article ↗
            </a>
          )}
          <button
            type="button"
            className="encore-shell-action kinship-button encore-focus-ring"
            onClick={onClose}
          >
            {node.isMystery ? 'Keep Guessing' : 'Back to Tree'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface KinshipSvgTreeProps {
  state: KinshipPlayState;
}

export function KinshipSvgTree({ state }: KinshipSvgTreeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const idPrefix = useId();
  const [orientation, setOrientation] = useState<TreeOrientation>('vertical');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Detail Modal State
  const [inspectNode, setInspectNode] = useState<KinshipTreeNode | null>(null);

  // Pan & Zoom state
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
    pointerId: -1,
    moved: false,
  });

  const treeRoot = useMemo(() => buildKinshipTree(state), [state]);
  const layout = useMemo(() => layoutKinshipTree(treeRoot, orientation), [treeRoot, orientation]);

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
      layout.nodes.find((n) => n.isMystery || n.isTarget) || layout.nodes[layout.nodes.length - 1];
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

  // Mouse / pointer drag handlers for pan (only capture when dragged > 5px)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as Element).closest('button')) return;

    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      pointerId: e.pointerId,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (dragStart.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;

    if (!dragStart.current.moved) {
      if (Math.hypot(dx, dy) > 5) {
        dragStart.current.moved = true;
        setIsDragging(true);
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          // pointer capture safety
        }
      } else {
        return;
      }
    }

    setPan({
      x: dragStart.current.panX + dx,
      y: dragStart.current.panY + dy,
    });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (dragStart.current.pointerId === e.pointerId) {
      if (dragStart.current.moved) {
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {
          // pointer capture safety
        }
      }
      dragStart.current.pointerId = -1;
      dragStart.current.moved = false;
      setIsDragging(false);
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

  const handleSelectNode = (node: KinshipTreeNode) => {
    setSelectedNodeId(node.id);
    setInspectNode(node);
  };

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
            onClick={() => setOrientation((o) => (o === 'vertical' ? 'horizontal' : 'vertical'))}
            aria-label={`Switch to ${orientation === 'vertical' ? 'horizontal' : 'vertical'} orientation`}
            title="Toggle orientation"
          >
            {orientation === 'vertical' ? 'Top-down' : 'Left-to-right'}
          </button>
        </div>
      </div>

      {/* Taxonomic Rank Hierarchy Legend */}
      <div className="kinship-tree-legend" role="list" aria-label="Taxonomic rank hierarchy key">
        <span className="kinship-legend-label">Ranks:</span>
        {RANK_ORDER.map((rank, index) => (
          <React.Fragment key={rank}>
            <div className={`kinship-legend-item kinship-legend-item--${rank}`} role="listitem">
              <span
                className={`kinship-legend-dot kinship-legend-dot--${rank}`}
                aria-hidden="true"
              />
              <span className="kinship-legend-name">
                {rank.charAt(0).toUpperCase() + rank.slice(1)}
              </span>
            </div>
            {index < RANK_ORDER.length - 1 && (
              <span className="kinship-legend-arrow" aria-hidden="true">
                →
              </span>
            )}
          </React.Fragment>
        ))}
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
        <svg className="kinship-tree-svg" width="100%" height="100%" aria-hidden="true">
          <defs>
            {/* Subtle editorial dot-grid pattern */}
            <pattern id={`${idPrefix}-grid`} width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="12" cy="12" r="1" fill="var(--encore-border)" opacity="0.6" />
            </pattern>

            {/* Gradient for shared evolutionary ancestry branches */}
            <linearGradient id={`${idPrefix}-shared-grad`} x1="0%" y1="0%" x2="100%" y2="100%">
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

                let cardClass = `kinship-node-card kinship-node-card--rank-${node.rank}`;
                if (node.isMystery) cardClass += ' kinship-node-card--mystery';
                else if (node.isTarget) cardClass += ' kinship-node-card--target';
                else if (node.shared) cardClass += ' kinship-node-card--shared';
                else if (node.guessed) cardClass += ' kinship-node-card--guessed';

                if (isSelected) cardClass += ' kinship-node-card--selected';

                const badgeWidth = node.isMystery ? 58 : Math.max(42, node.rank.length * 7.5 + 14);

                return (
                  <g
                    key={node.id}
                    className={`kinship-tree-node ${cardClass}`}
                    transform={`translate(${node.x}, ${node.y})`}
                    data-node-id={node.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`Inspect ${node.commonName || node.name}, rank ${node.rank}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectNode(node);
                    }}
                    onPointerUp={(e) => {
                      if (!dragStart.current.moved) {
                        e.stopPropagation();
                        handleSelectNode(node);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectNode(node);
                      }
                    }}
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

                    {/* Left Rank Accent Stripe */}
                    <rect
                      x="0"
                      y="0"
                      width="5"
                      height={node.height}
                      rx="2.5"
                      className={`kinship-card-accent-bar kinship-card-accent-bar--${node.rank}`}
                    />

                    {/* Rank Pill Badge */}
                    <g transform="translate(12, 8)">
                      <rect
                        width={badgeWidth}
                        height="18"
                        rx="5"
                        className={`kinship-rank-badge kinship-rank-badge--${node.rank}`}
                      />
                      <text
                        x={badgeWidth / 2}
                        y="12.5"
                        textAnchor="middle"
                        className={`kinship-rank-text kinship-rank-text--${node.rank}`}
                      >
                        {node.isMystery ? 'TARGET' : node.rank.toUpperCase()}
                      </text>
                    </g>

                    {/* Status Pill (Shared, Guess #N, Target) */}
                    {node.shared && !node.isMystery && !node.isTarget && (
                      <g transform={`translate(${node.width - 58}, 8)`}>
                        <rect
                          width="46"
                          height="16"
                          rx="4"
                          className="kinship-status-badge kinship-status-badge--shared"
                        />
                        <text x="23" y="11.5" textAnchor="middle" className="kinship-status-text">
                          SHARED
                        </text>
                      </g>
                    )}

                    {node.guessed && (
                      <g transform={`translate(${node.width - 66}, 8)`}>
                        <rect
                          width="54"
                          height="16"
                          rx="4"
                          className="kinship-status-badge kinship-status-badge--guessed"
                        />
                        <text x="27" y="11.5" textAnchor="middle" className="kinship-status-text">
                          GUESS #{node.guessIndex}
                        </text>
                      </g>
                    )}

                    {node.isTarget && (
                      <g transform={`translate(${node.width - 58}, 8)`}>
                        <rect
                          width="46"
                          height="16"
                          rx="4"
                          className="kinship-status-badge kinship-status-badge--target"
                        />
                        <text x="23" y="11.5" textAnchor="middle" className="kinship-status-text">
                          {node.guessed ? 'FOUND' : 'ANSWER'}
                        </text>
                      </g>
                    )}

                    {/* Node Typography */}
                    {isSpecies ? (
                      <>
                        <text
                          x="12"
                          y="37"
                          className="kinship-node-title kinship-node-title--species"
                        >
                          {node.commonName || node.name}
                        </text>
                        {node.scientificName && (
                          <text x="12" y="52" className="kinship-node-scientific">
                            {node.scientificName}
                          </text>
                        )}
                      </>
                    ) : (
                      <text x="12" y="39" className="kinship-node-title kinship-node-title--taxon">
                        {node.name}
                      </text>
                    )}

                    {/* Info tap affordance */}
                    <g
                      className="kinship-card-info-affordance"
                      transform={`translate(${node.width - 24}, ${node.height - 22})`}
                      aria-hidden="true"
                    >
                      <circle cx="9" cy="9" r="8" className="kinship-info-icon-bg" />
                      <text x="9" y="12.5" textAnchor="middle" className="kinship-info-icon-text">
                        i
                      </text>
                    </g>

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

      {/* Animal & Taxonomic Group Detail Popup Modal */}
      {inspectNode && <TaxonDetailModal node={inspectNode} onClose={() => setInspectNode(null)} />}
    </div>
  );
}
