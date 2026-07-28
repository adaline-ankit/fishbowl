import React, { useCallback, useRef, useState } from 'react';
import World from './components/World.jsx';
import Ticker from './components/Ticker.jsx';
import HUD from './components/HUD.jsx';
import { GraphModel } from './lib/graphModel.js';
import { useEventStream } from './lib/useEventStream.js';

export default function App() {
  const gmRef = useRef(new GraphModel());
  const effectsRef = useRef([]);
  const [graph, setGraph] = useState({ nodes: [], links: [], __byId: new Map() });
  const [stats, setStats] = useState({ tokens: 0, events: 0, agents: 0, files: 0, startedAt: null });
  const [ticker, setTicker] = useState([]);

  const handlerRef = useRef();
  handlerRef.current = useCallback((batch) => {
    const gm = gmRef.current;
    for (const e of batch) {
      const fx = gm.apply(e);
      if (fx.length) effectsRef.current.push(...fx);
    }
    // new array wrappers (stable node objects → positions persist, new identity → re-render)
    setGraph({ nodes: [...gm.nodes], links: [...gm.links], __byId: gm.nodesById });
    setStats({ ...gm.stats });
    setTicker((prev) => [...batch.slice().reverse(), ...prev].slice(0, 44));
  }, []);

  const status = useEventStream(handlerRef);

  return (
    <div className="app">
      <World graphData={graph} effectsRef={effectsRef} />
      <HUD status={status} stats={stats} />
      <Ticker events={ticker} />
      <div className="hint">agents spawn · pulse when working · bloom on file edits · 🎉 on task done · ember on fail</div>
    </div>
  );
}
