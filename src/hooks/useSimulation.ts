import { useCallback, useEffect, useRef, useState } from 'react';
import { computeStats, createWorld, snapshot, stepWorld, type SimWorld } from '@/sim/engine';
import { persistence } from '@/lib/persistence';
import type { Scenario, SimSnapshot } from '@/sim/types';

const AUTOSAVE_INTERVAL_S = 300; // every 5 simulated minutes

export interface UseSimulation {
  snap: SimSnapshot;
  world: SimWorld;
  running: boolean;
  savedRuns: { id: string; label: string; scenario: string; created_at: string }[];
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  play: () => void;
  pause: () => void;
  reset: (scenario?: Scenario) => void;
  setSpeed: (speed: number) => void;
  setScenario: (scenario: Scenario) => void;
  toggleSignalHold: (signalId: string) => void;
  resolveIncident: (incidentId: string) => void;
  saveNow: (label?: string) => Promise<void>;
}

let worldInstance: SimWorld | null = null;

function getWorld(): SimWorld {
  if (!worldInstance) worldInstance = createWorld('normal');
  return worldInstance;
}

export function useSimulation(): UseSimulation {
  const worldRef = useRef<SimWorld>(getWorld());
  const [snap, setSnap] = useState<SimSnapshot>(() => snapshot(worldRef.current));
  const [savedRuns, setSavedRuns] = useState<UseSimulation['savedRuns']>([]);
  const [saveStatus, setSaveStatus] = useState<UseSimulation['saveStatus']>('idle');
  const lastSaveClockRef = useRef(0);
  const worldRefCurrent = worldRef.current;

  useEffect(() => {
    let raf: number;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      stepWorld(worldRefCurrent, dt);
      // publish snapshots at ~8fps to limit re-renders
      if (!loop.lastPublish || now - loop.lastPublish > 120) {
        loop.lastPublish = now;
        setSnap(snapshot(worldRefCurrent));
      }
      raf = requestAnimationFrame(loop);
    };
    loop.lastPublish = 0;
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [worldRefCurrent]);

  const loadRuns = useCallback(() => {
    persistence.listRuns().then((runs) =>
      setSavedRuns(runs.map((r) => ({ id: r.id, label: r.label, scenario: r.scenario, created_at: r.created_at })))
    );
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const saveNow = useCallback(
    async (label = 'autosave') => {
      setSaveStatus('saving');
      const s = snapshot(worldRefCurrent);
      const runId = await persistence.saveRun(label, s);
      await persistence.saveIncidents(runId, worldRefCurrent.incidents);
      await persistence.saveTimetable(runId, worldRef.current.timetable);
      setSaveStatus(runId ? 'saved' : 'error');
      if (runId) loadRuns();
      setTimeout(() => setSaveStatus('idle'), 2000);
    },
    [worldRefCurrent, loadRuns]
  );

  // periodic autosave of sim state + incidents
  useEffect(() => {
    if (snap.clockS - lastSaveClockRef.current >= AUTOSAVE_INTERVAL_S) {
      lastSaveClockRef.current = snap.clockS;
      void saveNow('autosave');
    }
  }, [snap.clockS, saveNow]);

  const play = useCallback(() => {
    worldRefCurrent.running = true;
    setSnap(snapshot(worldRefCurrent));
  }, [worldRefCurrent]);

  const pause = useCallback(() => {
    worldRefCurrent.running = false;
    setSnap(snapshot(worldRefCurrent));
  }, [worldRefCurrent]);

  const reset = useCallback(
    (scenario?: Scenario) => {
      const sc = scenario ?? worldRefCurrent.scenario;
      worldInstance = createWorld(sc);
      worldRef.current = worldInstance;
      lastSaveClockRef.current = 0;
      setSnap(snapshot(worldInstance));
    },
    [worldRefCurrent]
  );

  const setSpeed = useCallback(
    (speed: number) => {
      worldRefCurrent.speed = speed;
      setSnap(snapshot(worldRefCurrent));
    },
    [worldRefCurrent]
  );

  const setScenario = useCallback(
    (scenario: Scenario) => {
      worldRefCurrent.scenario = scenario;
      setSnap(snapshot(worldRefCurrent));
    },
    [worldRefCurrent]
  );

  const toggleSignalHold = useCallback(
    (signalId: string) => {
      const sig = worldRefCurrent.signals.find((s) => s.id === signalId);
      if (!sig) return;
      sig.held = !sig.held;
      sig.state = sig.held ? 'red' : 'green';
      setSnap(snapshot(worldRefCurrent));
    },
    [worldRefCurrent]
  );

  const resolveIncident = useCallback(
    (incidentId: string) => {
      const inc = worldRefCurrent.incidents.find((i) => i.id === incidentId);
      if (!inc || inc.status === 'resolved') return;
      inc.status = 'resolved';
      inc.resolvedAtS = worldRefCurrent.clockS;
      if (inc.signalId) {
        const sig = worldRefCurrent.signals.find((s) => s.id === inc.signalId);
        if (sig) sig.held = false;
      }
      setSnap(snapshot(worldRefCurrent));
    },
    [worldRefCurrent]
  );

  return {
    snap,
    world: worldRefCurrent,
    running: snap.running,
    savedRuns,
    saveStatus,
    play,
    pause,
    reset,
    setSpeed,
    setScenario,
    toggleSignalHold,
    resolveIncident,
    saveNow,
  };
}

export { computeStats };
