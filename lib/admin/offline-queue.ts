"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Round cards waiting to reach the server, kept in this phone's localStorage so a lost connection
 * (or a closed tab) loses nothing. Sent one at a time, oldest first; the server replaces a round
 * sent twice, so retrying is safe. A round leaves the queue only when the server has confirmed it
 * or refused it (then the moderator sees why).
 */
export type QueuedRound<C> = { round: number; cards: C[]; at: number };
type Send<C> = (round: number, cards: C[]) => Promise<{ error?: string; ok?: string }>;

const key = (boutId: string) => `cinu-kalendars:raundi:${boutId}`;

function read<C>(boutId: string): QueuedRound<C>[] {
  try {
    const raw = localStorage.getItem(key(boutId));
    return raw ? (JSON.parse(raw) as QueuedRound<C>[]) : [];
  } catch {
    return [];
  }
}

function write<C>(boutId: string, q: QueuedRound<C>[]) {
  try {
    if (q.length) localStorage.setItem(key(boutId), JSON.stringify(q));
    else localStorage.removeItem(key(boutId));
  } catch {
    // Storage full or blocked: the round is still sent while the page is open.
  }
}

const onlineNow = () => (typeof navigator === "undefined" ? true : navigator.onLine);
function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useRoundQueue<C>(boutId: string, send: Send<C>) {
  const [queue, setQueue] = useState<QueuedRound<C>[]>([]);
  const [failed, setFailed] = useState(false);
  const [refused, setRefused] = useState<string>("");
  const [confirmed, setConfirmed] = useState<number[]>([]);
  const online = useSyncExternalStore(subscribeOnline, onlineNow, () => true);
  const busy = useRef(false);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      for (;;) {
        const q = read<C>(boutId);
        if (!q.length) break;
        const item = q[0];
        let res: { error?: string; ok?: string };
        try {
          res = await sendRef.current(item.round, item.cards);
        } catch {
          // No connection (or the server is unreachable): keep it, try again later.
          setFailed(true);
          break;
        }
        setFailed(false);
        const rest = read<C>(boutId).filter((x) => !(x.at === item.at && x.round === item.round));
        write(boutId, rest);
        setQueue(rest);
        if (res.error) setRefused(`${item.round}. raunds netika saglabāts: ${res.error}`);
        else setConfirmed((c) => [...c, item.round]);
      }
    } finally {
      busy.current = false;
    }
  }, [boutId]);

  // Load what an earlier visit left, and keep trying: on reconnect and every 5 seconds.
  useEffect(() => {
    Promise.resolve().then(() => {
      setQueue(read<C>(boutId));
      void flush();
    });
    const t = setInterval(() => {
      if (read<C>(boutId).length) void flush();
    }, 5000);
    const again = () => void flush();
    window.addEventListener("online", again);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", again);
    };
  }, [boutId, flush]);

  const enqueue = useCallback(
    (round: number, cards: C[]) => {
      // A newer entry for the same round replaces an older one still waiting.
      const q = [
        ...read<C>(boutId).filter((x) => x.round !== round),
        { round, cards, at: Date.now() },
      ];
      write(boutId, q);
      setQueue(q);
      setRefused("");
      setConfirmed((c) => c.filter((r) => r !== round));
      void flush();
    },
    [boutId, flush],
  );

  return {
    /** Rounds waiting to be sent, oldest first. */
    queue,
    /** No connection (the browser says so, or the last send failed). */
    offline: !online || failed,
    /** The server refused a round: why. */
    refused,
    /** Rounds the server confirmed during this visit. */
    confirmed,
    enqueue,
  };
}
