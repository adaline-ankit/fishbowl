import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { GraphModel } from './lib/graphModel.js';
import { useEventStream } from './lib/useEventStream.js';

export default function App() {
  const gmRef = useRef(new GraphModel());
  const effectsRef = useRef([]);
  const [graph, setGraph] = useState({ nodes: [], links: [], __byId: new Map() });
  const [stats, setStats] = useState({ tokens: 0, events: 0, agents: 0, files: 0, startedAt: null, todos: [], notifications: [] });
  const [ticker, setTicker] = useState([]);
  const [hover, setHover] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const handlerRef = useRef();
  handlerRef.current = useCallback((batch) => {
    const gm = gmRef.current;
    for (const e of batch) {
      const fx = gm.apply(e);
      if (fx.length) effectsRef.current.push(...fx);
    }
    setGraph({ nodes: [...gm.nodes], links: [...gm.links], __byId: gm.nodesById });
    setStats({ ...gm.stats });
    setTicker((prev) => [...batch.slice().reverse(), ...prev].slice(0, 44));
  }, []);

  const status = useEventStream(handlerRef);

  // periodic groom so idle sessions stay tidy (event-driven grooming covers active ones)
  useEffect(() => {
    const id = setInterval(() => {
      const gm = gmRef.current;
      const before = gm.nodes.length;
      gm.groom(performance.now());
      if (gm.nodes.length !== before) {
        setGraph({ nodes: [...gm.nodes], links: [...gm.links], __byId: gm.nodesById });
        setStats({ ...gm.stats });
      }
    }, 1500);
    return () => clearInterval(id);
  }, []);

  const empty = graph.nodes.length === 0;
  const mood = stats.agents > 2 ? '🐠' : stats.agents > 0 ? '🐟' : '😴';
  const selected = selectedId ? graph.__byId.get(selectedId) : null;
  const toasts = (stats.notifications || []).filter((n) => Date.now() - n.t < 5000);

  return (
    <div className="app">
      <Starfield />
      <World graphData={graph} effectsRef={effectsRef} onHover={setHover} onSelect={(n) => setSelectedId(n.id)} />
      <div className="vignette" />

      {stats.prompt && (
        <div className="promptbar glass">
          <span className="pb-tag">task</span>
          <span className="pb-text">{stats.prompt.length > 120 ? stats.prompt.slice(0, 119) + '…' : stats.prompt}</span>
        </div>
      )}

      <HUD status={status} stats={stats} />
      <Ticker events={ticker} />
      <AgentsPanel nodes={graph.nodes} stats={stats} />
      <QuestLog todos={stats.todos} />
      <Toasts items={toasts} />
      <Legend />
      <Tooltip hover={hover} />
      <NodeDetail node={selected} onClose={() => setSelectedId(null)} />

      {empty && (
        <div className="empty">
          <div className="empty-fish">🐠</div>
          <div className="empty-title">waiting for a session…</div>
          <div className="empty-sub">run <code>claude</code> in a hooked repo, or the simulator will start swimming shortly</div>
        </div>
      )}

      <div className="mascot" title="fishbowl mood">{mood}</div>
      <div className="hint">click any node to inspect · agents pulse when working · 🎉 on task done · ember on fail</div>
    </div>
  );
}
