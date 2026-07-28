import { useEffect, useState } from 'react';

// Connects to the SSE stream, buffers events, and flushes batches on requestAnimationFrame.
// Never triggers React state per-event (SPEC §5.4 perf rule). handlerRef.current(batch) is
// called at most once per frame with all events received since the last frame.
export function useEventStream(handlerRef) {
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    const pending = [];
    let raf = 0;
    const es = new EventSource('/events');
    es.onopen = () => setStatus('live');
    es.onerror = () => setStatus('reconnecting');
    es.onmessage = (m) => {
      try { pending.push(JSON.parse(m.data)); } catch { /* ignore keep-alives */ }
    };
    const loop = () => {
      if (pending.length) {
        const batch = pending.splice(0, pending.length);
        try { handlerRef.current?.(batch); } catch (err) { console.error(err); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { es.close(); cancelAnimationFrame(raf); };
  }, [handlerRef]);

  return status;
}
