import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import World from './components/World.jsx';
import Ticker from './components/Ticker.jsx';
import HUD from './components/HUD.jsx';
import Legend from './components/Legend.jsx';
import Tooltip from './components/Tooltip.jsx';
import Starfield from './components/Starfield.jsx';
import AgentsPanel from './components/AgentsPanel.jsx';
import QuestLog from './components/QuestLog.jsx';
import Toasts from './components/Toasts.jsx';
import NodeDetail from './components/NodeDetail.jsx';
import Timeline from './components/Timeline.jsx';
import SkinPicker from './components/SkinPicker.jsx';
import { GraphModel } from './lib/graphModel.js';
import { useEventStream } from './lib/useEventStream.js';

const promptText = (e) => e.raw?.prompt || e.raw?.user_prompt || e.message || 'prompt';

// Given the full graph and a set of collapsed node ids, hide every descendant of a collapsed node
// and stamp each collapsed node with how many children it's hiding (for the "+N" badge). This is
// what lets you fold up a directory / agent / session so a busy session stays a clean picture.
function computeVisible(graph, collapsed) {
  const idOf = (x) => (typeof x === 'object' ? x.id : x);
  if (!collapsed || collapsed.size === 0) {
    for (const n of graph.nodes) { n.hiddenCount = 0; n.collapsedView = false; }
    return graph;
  }
  const kids = new Map();
  for (const l of graph.links) {
    const s = idOf(l.source);
    if (!kids.has(s)) kids.set(s, []);
    kids.get(s).push(idOf(l.target));
  }
  const hidden = new Set();
  const countUnder = (root) => {
    let c = 0; const st = [...(kids.get(root) || [])]; const seen = new Set();
    while (st.length) { const n = st.pop(); if (seen.has(n)) continue; seen.add(n); hidden.add(n); c++; for (const k of (kids.get(n) || [])) st.push(k); }
    return c;
  };
  const counts = new Map();
  for (const c of collapsed) counts.set(c, countUnder(c));
  const nodes = graph.nodes.filter((n) => !hidden.has(n.id));
  for (const n of nodes) { n.hiddenCount = counts.get(n.id) || 0; n.collapsedView = collapsed.has(n.id); }
  const links = graph.links.filter((l) => !hidden.has(idOf(l.source)) && !hidden.has(idOf(l.target)));
  return { nodes, links, __byId: new Map(nodes.map((n) => [n.id, n])) };
}

export default function App() {
  const gmRef = useRef(new GraphModel());
  const effectsRef = useRef([]);
  const historyRef = useRef([]);
  const chaptersRef = useRef([]);
  const [graph, setGraph] = useState({ nodes: [], links: [], __byId: new Map() });
  const [stats, setStats] = useState({ tokens: 0, events: 0, agents: 0, files: 0, startedAt: null, todos: [], notifications: [] });
  const [ticker, setTicker] = useState([]);
  const [hover, setHover] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [chapterCount, setChapterCount] = useState(0);
  const [skin, setSkin] = useState('lights');
  const [memeUrls, setMemeUrls] = useState({});
  const [cinematic, setCinematic] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());

  const toggleCollapse = useCallback((node) => {
    if (!node) return;
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(node.id)) next.delete(node.id); else next.add(node.id);
      return next;
    });
  }, []);

  // replay
  const [replayId, setReplayId] = useState(null);
  const [replayGraph, setReplayGraph] = useState(null);
  const replayEffects = useRef([]);
  const replayTimer = useRef(null);

  const lastCounts = useRef({ n: -1, l: -1 });
  const handlerRef = useRef();
  handlerRef.current = useCallback((batch) => {
    const gm = gmRef.current;
    for (const e of batch) {
      const fx = gm.apply(e);
      if (fx.length) effectsRef.current.push(...fx);
      historyRef.current.push(e);
      if (historyRef.current.length > 8000) historyRef.current.shift();
      // chapters: new one on session start or a user prompt
      if (e.kind === 'session.start' || e.kind === 'prompt') {
        chaptersRef.current.push({ id: e.id, kind: e.kind === 'prompt' ? 'prompt' : 'session', label: e.kind === 'prompt' ? promptText(e) : 'session start', ts: e.ts, events: [] });
        if (chaptersRef.current.length > 60) chaptersRef.current.shift();
        setChapterCount(chaptersRef.current.length);
      }
      const cur = chaptersRef.current[chaptersRef.current.length - 1];
      if (cur) cur.events.push(e);
    }
    // Only push a NEW graph object when the structure (node/link count) actually changed. Node
    // visuals (heat/pulse/dead/label) are read from stable node refs every frame in the canvas
    // renderer, so we don't need a React update for them — and NOT re-sending graphData on every
    // event stops react-force-graph from reheating its physics constantly (which made nodes drift
    // and impossible to click). The graph now settles between real structural changes.
    const nc = gm.nodes.length, lc = gm.links.length;
    if (nc !== lastCounts.current.n || lc !== lastCounts.current.l) {
      lastCounts.current = { n: nc, l: lc };
      setGraph({ nodes: [...gm.nodes], links: [...gm.links], __byId: gm.nodesById });
    }
    setStats({ ...gm.stats });
    setTicker((prev) => [...batch.slice().reverse(), ...prev].slice(0, 44));
  }, []);

  const status = useEventStream(handlerRef);

  // periodic groom so idle sessions stay tidy
  useEffect(() => {
    const id = setInterval(() => {
      const gm = gmRef.current; const before = gm.nodes.length;
      gm.groom();
      if (gm.nodes.length !== before) { setGraph({ nodes: [...gm.nodes], links: [...gm.links], __byId: gm.nodesById }); setStats({ ...gm.stats }); }
    }, 1500);
    return () => clearInterval(id);
  }, []);

  // keyboard: Esc closes the inspector / exits replay & cinematic; F toggles cinematic.
  // Ignore shortcuts while typing in a field (e.g. the Giphy search box).
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      if (e.key === 'Escape') { setSelectedId(null); setCinematic(false); backToLive(); return; }
      if (e.key === 'f' || e.key === 'F') setCinematic((c) => !c);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const backToLive = () => {
    if (replayTimer.current) clearInterval(replayTimer.current);
    replayTimer.current = null;
    setReplayId(null); setReplayGraph(null);
  };

  const startReplay = (chapter) => {
    if (replayTimer.current) clearInterval(replayTimer.current);
    const gm2 = new GraphModel({ groom: false });
    replayEffects.current = [];
    setReplayId(chapter.id);
    const evs = chapter.events;
    let i = 0;
    const step = Math.max(45, Math.floor(4200 / Math.max(1, evs.length)));
    setReplayGraph({ nodes: [], links: [], __byId: gm2.nodesById });
    replayTimer.current = setInterval(() => {
      if (i >= evs.length) { clearInterval(replayTimer.current); replayTimer.current = null; return; }
      const fx = gm2.apply(evs[i]);
      if (fx.length) replayEffects.current.push(...fx);
      setReplayGraph({ nodes: [...gm2.nodes], links: [...gm2.links], __byId: gm2.nodesById });
      i++;
    }, step);
  };

  const empty = graph.nodes.length === 0 && !replayId;
  const mood = stats.agents > 2 ? '🐠' : stats.agents > 0 ? '🐟' : '😴';
  const selected = selectedId ? graph.__byId.get(selectedId) : null;
  const toasts = (stats.notifications || []).filter((n) => Date.now() - n.t < 5000);
  const visibleGraph = useMemo(() => computeVisible(graph, collapsed), [graph, collapsed]);
  const shownGraph = replayId ? (replayGraph || { nodes: [], links: [], __byId: new Map() }) : visibleGraph;
  const replayChapter = replayId ? chaptersRef.current.find((c) => c.id === replayId) : null;

  return (
    <div className={`app ${cinematic ? 'cinematic' : ''} ${selectedId ? 'inspecting' : ''}`}>
      <Starfield />
      <World graphData={shownGraph} effectsRef={replayId ? replayEffects : effectsRef} onHover={setHover} onSelect={(n) => setSelectedId(n.id)} onCollapse={toggleCollapse} skin={skin} memeUrls={memeUrls} frozen={!!selectedId} selectedId={selectedId} />
      <div className="vignette" />

      {stats.prompt && !replayId && (
        <div className="promptbar glass"><span className="pb-tag">task</span><span className="pb-text">{stats.prompt.length > 120 ? stats.prompt.slice(0, 119) + '…' : stats.prompt}</span></div>
      )}
      {replayChapter && (
        <div className="promptbar glass replaybar"><span className="pb-tag rp">▮ replay</span><span className="pb-text">{replayChapter.label}</span><button className="rp-live" onClick={backToLive}>✕ live</button></div>
      )}

      <HUD status={status} stats={stats} />
      <Ticker events={ticker} />
      <AgentsPanel nodes={graph.nodes} stats={stats} />
      <QuestLog todos={stats.todos} />
      <Toasts items={toasts} />
      <Legend />
      <SkinPicker skin={skin} setSkin={setSkin} memeUrls={memeUrls} setMemeUrls={setMemeUrls} />
      <Tooltip hover={hover && hover.node?.id !== selectedId ? hover : null} />
      <NodeDetail
        node={selected}
        collapsed={selected ? collapsed.has(selected.id) : false}
        onToggleCollapse={() => selected && toggleCollapse(selected)}
        onClose={() => setSelectedId(null)}
        onPick={(ref) => {
          if (ref?.kind === 'file' && ref.path) {
            const hit = graph.nodes.find((n) => n.kind === 'file' && n.path === ref.path);
            if (hit) setSelectedId(hit.id);
          }
        }}
      />
      <Timeline chapters={chaptersRef.current} replayId={replayId} onSelect={startReplay} onLive={backToLive} />

      {empty && (
        <div className="empty">
          <div className="empty-fish">🐠</div>
          <div className="empty-title">waiting for a session…</div>
          <div className="empty-sub">run <code>claude</code> in a hooked repo, or the simulator will start swimming shortly</div>
        </div>
      )}

      <div className="mascot" title="fishbowl mood">{mood}</div>
      <div className="hint">click to inspect · double-click to collapse · timeline to replay · F for cinematic</div>
    </div>
  );
}
