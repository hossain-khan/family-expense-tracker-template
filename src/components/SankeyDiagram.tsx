import React, { useMemo, useState, useRef } from 'react';
import { sankey as d3Sankey, sankeyLinkHorizontal, SankeyNode } from 'd3-sankey';
import { Transaction } from '../types/finance';
import { getCategoryColor } from '../utils/categories';
import { formatCurrency, formatMonthLabel } from '../utils/formatters';
import { Info, Sparkles, Calendar, Maximize2, ZoomIn, ZoomOut, RotateCcw, X, Move } from 'lucide-react';

interface SankeyDiagramProps {
  transactions: Transaction[];
  onCategoryClick?: (category: string | null, context?: { isFullscreen?: boolean }) => void;
  onSelectCategory?: (category: string | null, context?: { isFullscreen?: boolean }) => void;
  onViewTransactions?: () => void;
  selectedCategory?: string | null;
  showTransfers?: boolean;
  selectedMonth?: string;
  onMonthChange?: (month: string) => void;
  onSelectMonth?: (month: string) => void;
}

interface CustomNode {
  id: string;
  name: string;
  category: string;
  color: string;
  type: 'income' | 'hub' | 'expense' | 'savings';
}

interface CustomLink {
  source: number;
  target: number;
  value: number;
  color?: string;
}

export const SankeyDiagram: React.FC<SankeyDiagramProps> = ({
  transactions = [],
  onCategoryClick,
  onSelectCategory,
  onViewTransactions,
  selectedCategory,
  showTransfers = false,
  selectedMonth: externalSelectedMonth,
  onMonthChange: externalOnMonthChange,
  onSelectMonth: externalOnSelectMonth,
}) => {
  const handleCategorySelect = onCategoryClick || onSelectCategory;
  const handleMonthChange = externalOnMonthChange || externalOnSelectMonth;
  const [internalMonth, setInternalMonth] = useState<string>('all');
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [hoveredLink, setHoveredLink] = useState<{ source: string; target: string; value: number } | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);

  const selectedMonth = externalSelectedMonth !== undefined ? externalSelectedMonth : internalMonth;

  const onMonthSelectHandler = (month: string) => {
    if (handleMonthChange) {
      handleMonthChange(month);
    } else {
      setInternalMonth(month);
    }
  };

  const handleZoomIn = () => setZoomLevel(prev => Math.min(3.5, prev + 0.25));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(0.5, prev - 0.25));
  const handleResetZoom = () => {
    setZoomLevel(1);
    setPanPosition({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!isFullscreen) return;
    e.preventDefault();
    const zoomDelta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoomLevel(prev => Math.max(0.5, Math.min(3.5, prev + zoomDelta)));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isFullscreen || e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - panPosition.x, y: e.clientY - panPosition.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isFullscreen || !isDragging) return;
    setPanPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    (transactions || []).forEach(t => {
      if (t && t.date && t.date.length >= 7) {
        monthsSet.add(t.date.substring(0, 7));
      }
    });
    return Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filteredTx = useMemo(() => {
    return (transactions || []).filter(t => {
      if (!t) return false;
      if (!showTransfers && t.type === 'transfer') return false;
      if (selectedMonth !== 'all' && t.date && !t.date.startsWith(selectedMonth)) return false;
      return true;
    });
  }, [transactions, showTransfers, selectedMonth]);

  const { nodes, links, totalIncome, totalExpenses, netSavings } = useMemo(() => {
    const incomeCategories: Record<string, number> = {};
    const expenseCategories: Record<string, number> = {};
    let incSum = 0;
    let expSum = 0;

    filteredTx.forEach(t => {
      if (t.type === 'income') {
        incomeCategories[t.category] = (incomeCategories[t.category] || 0) + t.amount;
        incSum += t.amount;
      } else if (t.type === 'expense') {
        expenseCategories[t.category] = (expenseCategories[t.category] || 0) + t.amount;
        expSum += t.amount;
      } else if (showTransfers && t.type === 'transfer') {
        expenseCategories[t.category] = (expenseCategories[t.category] || 0) + t.amount;
        expSum += t.amount;
      }
    });

    const net = Math.max(0, incSum - expSum);

    const nodeList: CustomNode[] = [];
    const linkList: CustomLink[] = [];

    const incomeNodeIndices: Record<string, number> = {};
    Object.entries(incomeCategories).forEach(([cat, val]) => {
      if (val > 0) {
        const idx = nodeList.length;
        incomeNodeIndices[cat] = idx;
        nodeList.push({
          id: `inc-${cat}`,
          name: cat,
          category: cat,
          color: getCategoryColor(cat),
          type: 'income',
        });
      }
    });

    if (nodeList.length === 0 && expSum > 0) {
      nodeList.push({
        id: 'inc-fallback',
        name: 'Income & Deposits',
        category: 'Income',
        color: '#10b981',
        type: 'income',
      });
      incomeNodeIndices['Income & Deposits'] = 0;
      incSum = expSum;
    }

    const hubIndex = nodeList.length;
    nodeList.push({
      id: 'hub-main',
      name: selectedMonth !== 'all' ? `Funds (${formatMonthLabel(selectedMonth)})` : 'Total Income / Funds',
      category: 'Hub',
      color: '#6366f1',
      type: 'hub',
    });

    Object.entries(incomeCategories).forEach(([cat, val]) => {
      if (val > 0 && incomeNodeIndices[cat] !== undefined) {
        linkList.push({
          source: incomeNodeIndices[cat],
          target: hubIndex,
          value: val,
          color: getCategoryColor(cat),
        });
      }
    });

    Object.entries(expenseCategories).forEach(([cat, val]) => {
      if (val > 0) {
        const expIdx = nodeList.length;
        const color = getCategoryColor(cat);
        nodeList.push({
          id: `exp-${cat}`,
          name: cat,
          category: cat,
          color,
          type: 'expense',
        });
        linkList.push({
          source: hubIndex,
          target: expIdx,
          value: val,
          color,
        });
      }
    });

    if (net > 0) {
      const savingsIdx = nodeList.length;
      nodeList.push({
        id: 'savings-node',
        name: 'Net Savings / Surplus',
        category: 'Savings',
        color: '#10b981',
        type: 'savings',
      });
      linkList.push({
        source: hubIndex,
        target: savingsIdx,
        value: net,
        color: '#10b981',
      });
    }

    return {
      nodes: nodeList,
      links: linkList,
      totalIncome: incSum,
      totalExpenses: expSum,
      netSavings: incSum - expSum,
    };
  }, [filteredTx, showTransfers, selectedMonth]);

  const width = isFullscreen ? 1200 : 960;
  const minHeight = isFullscreen ? 700 : 580;
  const height = Math.max(minHeight, nodes.length * (isFullscreen ? 64 : 54));

  const graph = useMemo(() => {
    if (nodes.length === 0 || links.length === 0) return null;

    try {
      const nodeCount = Math.max(1, nodes.length);
      const adaptivePadding = Math.min(24, Math.max(18, Math.floor((height - 60) / (nodeCount * 2.0))));

      const sankeyGenerator = d3Sankey<CustomNode, CustomLink>()
        .nodeWidth(24)
        .nodePadding(adaptivePadding)
        .extent([
          [20, 24],
          [width - 20, height - 24],
        ]);

      return sankeyGenerator({
        nodes: nodes.map(n => ({ ...n })),
        links: links.map(l => ({ ...l })),
      });
    } catch (e) {
      console.error('Sankey calculation error:', e);
      return null;
    }
  }, [nodes, links, width, height]);

  const renderSVGCanvas = () => {
    if (!graph || graph.nodes.length === 0 || graph.links.length === 0) return null;

    const currentZoom = isFullscreen ? zoomLevel : 1;
    const currentPan = isFullscreen ? panPosition : { x: 0, y: 0 };

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[700px] select-none transition-transform duration-75"
        style={{
          transform: `translate(${currentPan.x}px, ${currentPan.y}px) scale(${currentZoom})`,
          transformOrigin: 'center center',
          maxHeight: isFullscreen ? 'calc(100vh - 180px)' : '850px',
        }}
      >
        <defs>
          {graph.links.map((link, idx) => {
            const sourceNode = link.source as unknown as SankeyNode<CustomNode, CustomLink>;
            const targetNode = link.target as unknown as SankeyNode<CustomNode, CustomLink>;
            const gradientId = `sankey-grad-${idx}`;
            return (
              <linearGradient
                key={gradientId}
                id={gradientId}
                gradientUnits="userSpaceOnUse"
                x1={sourceNode.x1}
                x2={targetNode.x0}
              >
                <stop offset="0%" stopColor={sourceNode.color || '#6366f1'} stopOpacity={0.65} />
                <stop offset="100%" stopColor={targetNode.color || '#8b5cf6'} stopOpacity={0.65} />
              </linearGradient>
            );
          })}
        </defs>

        <g fill="none">
          {graph.links.map((link, idx) => {
            const path = sankeyLinkHorizontal()(link as any);
            const sourceNode = link.source as unknown as SankeyNode<CustomNode, CustomLink>;
            const targetNode = link.target as unknown as SankeyNode<CustomNode, CustomLink>;
            const strokeWidth = Math.max(2, link.width || 0);

            const activeFocusNode = hoveredNode || selectedCategory || null;
            const isHighlighted =
              activeFocusNode === sourceNode.category ||
              activeFocusNode === targetNode.category ||
              activeFocusNode === sourceNode.name ||
              activeFocusNode === targetNode.name;

            const isDimmed = activeFocusNode !== null && !isHighlighted;

            return (
              <path
                key={`link-${idx}`}
                d={path || ''}
                stroke={`url(#sankey-grad-${idx})`}
                strokeWidth={strokeWidth}
                strokeOpacity={isDimmed ? 0.1 : isHighlighted ? 0.9 : 0.45}
                className="sankey-link cursor-pointer"
                onMouseEnter={() => {
                  setHoveredLink({
                    source: sourceNode.name,
                    target: targetNode.name,
                    value: link.value,
                  });
                }}
                onMouseLeave={() => setHoveredLink(null)}
              />
            );
          })}
        </g>

        <g>
          {graph.nodes.map((node, idx) => {
            const nodeWidth = (node.x1 || 0) - (node.x0 || 0);
            const nodeHeight = Math.max(14, (node.y1 || 0) - (node.y0 || 0));
            const isSelected = selectedCategory === node.category;
            const isHovered = hoveredNode === node.category || hoveredNode === node.name;

            return (
              <g
                key={`node-${idx}`}
                className="cursor-pointer group"
                onMouseEnter={() => setHoveredNode(node.category || node.name)}
                onMouseLeave={() => setHoveredNode(null)}
                onClick={() => {
                  if (handleCategorySelect && node.type !== 'hub') {
                    handleCategorySelect(isSelected ? null : node.category, { isFullscreen });
                  }
                }}
              >
                {(isHovered || isSelected) && (
                  <rect
                    x={(node.x0 || 0) - 3}
                    y={(node.y0 || 0) - 3}
                    width={nodeWidth + 6}
                    height={nodeHeight + 6}
                    fill={node.color}
                    opacity={0.35}
                    rx={6}
                    className="transition-all duration-200 blur-sm"
                  />
                )}

                <rect
                  x={node.x0 || 0}
                  y={node.y0 || 0}
                  width={nodeWidth}
                  height={nodeHeight}
                  fill={node.color}
                  rx={4}
                  stroke={isSelected ? '#ffffff' : 'rgba(255,255,255,0.25)'}
                  strokeWidth={isSelected ? 2.5 : 1}
                  className="transition-all duration-200 hover:brightness-125"
                />

                {nodeHeight < 28 ? (
                  <text
                    x={(node.x0 || 0) < width / 2 ? (node.x1 || 0) + 12 : (node.x0 || 0) - 12}
                    y={(node.y0 || 0) + nodeHeight / 2}
                    dy="0.35em"
                    textAnchor={(node.x0 || 0) < width / 2 ? 'start' : 'end'}
                    fill="#f8fafc"
                    fontSize={isFullscreen ? '12' : '11'}
                    fontWeight={node.type === 'hub' ? '700' : '600'}
                    className="pointer-events-none drop-shadow-md"
                  >
                    {node.name}{' '}
                    <tspan fill="#94a3b8" fontFamily="monospace" fontWeight="400">
                      &bull; {formatCurrency(node.value || 0)}
                    </tspan>
                  </text>
                ) : (
                  <>
                    <text
                      x={(node.x0 || 0) < width / 2 ? (node.x1 || 0) + 12 : (node.x0 || 0) - 12}
                      y={(node.y0 || 0) + nodeHeight / 2 - 7}
                      dy="0.35em"
                      textAnchor={(node.x0 || 0) < width / 2 ? 'start' : 'end'}
                      fill="#f8fafc"
                      fontSize={isFullscreen ? '13' : '12'}
                      fontWeight={node.type === 'hub' ? '700' : '600'}
                      className="pointer-events-none drop-shadow-md"
                    >
                      {node.name}
                    </text>

                    <text
                      x={(node.x0 || 0) < width / 2 ? (node.x1 || 0) + 12 : (node.x0 || 0) - 12}
                      y={(node.y0 || 0) + nodeHeight / 2 + 10}
                      dy="0.35em"
                      textAnchor={(node.x0 || 0) < width / 2 ? 'start' : 'end'}
                      fill="#94a3b8"
                      fontSize={isFullscreen ? '12' : '11'}
                      fontFamily="monospace"
                      className="pointer-events-none"
                    >
                      {formatCurrency(node.value || 0)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    );
  };

  return (
    <>
      <div className="glass-panel rounded-3xl p-6 relative overflow-hidden shadow-2xl border border-slate-800/80 my-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800/60">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <h2 className="text-xl font-bold text-white tracking-tight">Income &amp; Expense Sankey Flow</h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Interactive visualization showing how money flows from income sources through your total budget into
              categories and savings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-900/90 border border-indigo-500/30 px-3 py-1.5 rounded-xl shadow-lg">
              <Calendar className="w-4 h-4 text-indigo-400 flex-shrink-0" />
              <select
                value={selectedMonth}
                onChange={e => onMonthSelectHandler(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-slate-900 text-white">
                  All Months (Total Period)
                </option>
                {availableMonths.map(m => (
                  <option key={m} value={m} className="bg-slate-900 text-white">
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => {
                handleResetZoom();
                setIsFullscreen(true);
              }}
              title="Expand to Fullscreen View for Zoom & Pan"
              className="bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-lg cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Fullscreen
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4 text-xs font-semibold">
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-3 py-1 rounded-xl flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Income: {formatCurrency(totalIncome)}
          </div>
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 px-3 py-1 rounded-xl flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Expenses: {formatCurrency(totalExpenses)}
          </div>
          <div
            className={`px-3 py-1 rounded-xl flex items-center gap-1.5 border ${
              netSavings >= 0
                ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}
          >
            <span>Net Surplus: {formatCurrency(netSavings)}</span>
          </div>
        </div>

        {!graph || graph.nodes.length === 0 || graph.links.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center text-slate-400 my-4 flex flex-col items-center justify-center min-h-[300px]">
            <Info className="w-12 h-12 text-indigo-400 mb-3 animate-pulse" />
            <p className="text-lg font-medium text-slate-200">
              No flow data available for {formatMonthLabel(selectedMonth)}.
            </p>
          </div>
        ) : (
          <div ref={containerRef} className="w-full overflow-hidden relative">
            {renderSVGCanvas()}
          </div>
        )}

        {hoveredLink && (
          <div className="absolute top-4 right-6 bg-slate-900/95 border border-indigo-500/40 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md text-xs z-20 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
            <div className="text-slate-400 font-medium">
              {hoveredLink.source} → {hoveredLink.target}
            </div>
            <div className="text-indigo-300 font-bold text-sm font-mono mt-0.5">
              {formatCurrency(hoveredLink.value)}
              <span className="text-slate-400 font-normal text-xs ml-2">
                ({totalIncome > 0 ? ((hoveredLink.value / totalIncome) * 100).toFixed(1) : 0}% of income)
              </span>
            </div>
          </div>
        )}

        {selectedCategory && (
          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-300 bg-indigo-500/10 px-4 py-2 rounded-xl">
            <span>
              Filtering Dashboard by Category: <strong>{selectedCategory}</strong>
            </span>
            <div className="flex items-center gap-3">
              {onViewTransactions && (
                <button
                  onClick={onViewTransactions}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 text-indigo-200 font-semibold transition-colors cursor-pointer"
                >
                  View Transactions ↓
                </button>
              )}
              <button
                onClick={() => handleCategorySelect?.(null, { isFullscreen: false })}
                className="hover:underline text-indigo-400 font-semibold cursor-pointer"
              >
                Clear Filter
              </button>
            </div>
          </div>
        )}
      </div>

      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-[#090d16]/95 backdrop-blur-2xl flex flex-col p-6 overflow-hidden animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight">Income &amp; Expense Sankey Flow</h2>
                <p className="text-xs text-slate-400">
                  Fullscreen Mode • Scroll mouse wheel to zoom, click &amp; drag to pan
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {selectedCategory && (
                <button
                  onClick={() => handleCategorySelect?.(null, { isFullscreen: true })}
                  title="Clear selected category filter"
                  className="inline-flex items-center gap-1.5 bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/50 text-indigo-200 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-lg"
                >
                  <span>Selected: {selectedCategory}</span>
                  <span aria-hidden="true" className="text-indigo-300 font-bold">
                    ×
                  </span>
                </button>
              )}

              <div className="flex items-center gap-2 bg-slate-900 border border-indigo-500/30 px-3 py-1.5 rounded-xl shadow-lg">
                <Calendar className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                <select
                  value={selectedMonth}
                  onChange={e => onMonthSelectHandler(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-slate-900 text-white">
                    All Months (Total Period)
                  </option>
                  {availableMonths.map(m => (
                    <option key={m} value={m} className="bg-slate-900 text-white">
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold">
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-xl">
                  Income: {formatCurrency(totalIncome)}
                </div>
                <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 px-3 py-1.5 rounded-xl">
                  Expenses: {formatCurrency(totalExpenses)}
                </div>
                <div className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 px-3 py-1.5 rounded-xl">
                  Net: {formatCurrency(netSavings)}
                </div>
              </div>

              <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1 text-xs shadow-md">
                <button
                  onClick={handleZoomOut}
                  title="Zoom Out"
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2.5 font-mono text-xs font-semibold text-indigo-300 min-w-[48px] text-center">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  onClick={handleZoomIn}
                  title="Zoom In"
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={handleResetZoom}
                  title="Reset Zoom & Pan"
                  className="p-1.5 text-slate-400 hover:text-indigo-400 rounded-lg hover:bg-slate-800 transition-colors border-l border-slate-800 ml-1 pl-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={() => {
                  setIsFullscreen(false);
                  handleResetZoom();
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 p-2 rounded-xl transition-all cursor-pointer shadow-lg"
                title="Exit Fullscreen"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`flex-1 w-full h-full overflow-hidden relative flex items-center justify-center cursor-grab ${
              isDragging ? 'cursor-grabbing' : ''
            }`}
          >
            {renderSVGCanvas()}

            {hoveredLink && (
              <div className="absolute top-6 right-8 bg-slate-900/95 border border-indigo-500/40 px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-md text-xs z-30 pointer-events-none">
                <div className="text-slate-400 font-medium">
                  {hoveredLink.source} → {hoveredLink.target}
                </div>
                <div className="text-indigo-300 font-bold text-base font-mono mt-0.5">
                  {formatCurrency(hoveredLink.value)}
                  <span className="text-slate-400 font-normal text-xs ml-2">
                    ({totalIncome > 0 ? ((hoveredLink.value / totalIncome) * 100).toFixed(1) : 0}% of income)
                  </span>
                </div>
              </div>
            )}

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900/80 border border-slate-800 px-4 py-1.5 rounded-full text-[11px] text-slate-400 flex items-center gap-2 pointer-events-none shadow-xl">
              <Move className="w-3.5 h-3.5 text-indigo-400" />
              Drag mouse to pan • Scroll wheel to zoom in/out
            </div>
          </div>
        </div>
      )}
    </>
  );
};
