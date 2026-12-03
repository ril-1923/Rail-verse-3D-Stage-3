import { buildSignals, SEGMENTS, segmentBetween, stationById } from './network';
import { generateFleet } from './scheduling';
import type {
  Incident,
  MaintenanceTask,
  Scenario,
  Segment,
  Signal,
  SimEvent,
  SimSnapshot,
  SimStats,
  TimetableEntry,
  Train,
} from './types';

const MAINT_KINDS = ['inspection', 'track_renewal', 'signal_repair', 'rolling_stock', 'overhead_line'] as const;

export interface SimWorld {
  clockS: number;
  speed: number;
  scenario: Scenario;
  running: boolean;
  trains: Train[];
  signals: Signal[];
  timetable: TimetableEntry[];
  incidents: Incident[];
  maintenance: MaintenanceTask[];
  events: SimEvent[];
  /** segment id -> occupying train ids */
  occupancy: Record<string, string[]>;
  nextEventId: number;
  nextIncidentId: number;
  nextMaintId: number;
}

let rngState = 987654321;
function rng(): number {
  rngState = (rngState * 1103515245 + 12345) % 2147483648;
  return rngState / 2147483648;
}

export function createWorld(scenario: Scenario = 'normal'): SimWorld {
  rngState = 987654321;
  const fleet = generateFleet(scenario);
  const signals = buildSignals();

  const maintenance: MaintenanceTask[] = [];
  let maintId = 1;
  // a handful of scheduled maintenance windows across the day
  const assetPicks: { type: MaintenanceTask['assetType']; id: string; name: string }[] = [
    { type: 'segment', id: 'n2', name: 'Woldham–Ashvale' },
    { type: 'train', id: 'VA-102', name: 'Valley Line 2' },
    { type: 'train', id: 'VA-101', name: 'Valley Line 1' },
    { type: 'segment', id: 'v3', name: 'Fallowgate–Southbay' },
    { type: 'station', id: 'hvn', name: 'Havenport' },
  ];
  for (let i = 0; i < assetPicks.length; i++) {
    const pick = assetPicks[i];
    const kind = MAINT_KINDS[i % MAINT_KINDS.length];
    const startS = (8 + i * 2.5) * 3600;
    maintenance.push({
      id: `MT-${String(maintId++).padStart(3, '0')}`,
      assetType: pick.type,
      assetId: pick.id,
      assetName: pick.name,
      kind,
      status: 'scheduled',
      priority: i === 0 ? 'urgent' : i === 1 ? 'elevated' : 'routine',
      startS,
      endS: startS + 2 * 3600,
      notes:
        kind === 'track_renewal'
          ? 'Speed restriction likely while works are active.'
          : kind === 'signal_repair'
            ? 'Signal may be held at red during the window.'
            : 'Planned inspection, minor disruption possible.',
    });
  }
  return {
    clockS: 5.5 * 3600,
    speed: 1,
    scenario,
    running: false,
    trains: fleet.trains,
    signals,
    timetable: fleet.timetable,
    incidents: [],
    maintenance,
    events: [],
    occupancy: {},
    nextEventId: 1,
    nextIncidentId: 1,
    nextMaintId: maintId,
  };
}

function pushEvent(world: SimWorld, kind: SimEvent['kind'], message: string, trainId?: string, severity?: SimEvent['severity']) {
  world.events.unshift({ id: `E${world.nextEventId++}`, atS: world.clockS, kind, message, trainId, severity });
  if (world.events.length > 120) world.events.pop();
}

function trainOnSegment(train: Train): Segment | undefined {
  const from = train.route[train.legIndex];
  const to = train.route[train.legIndex + 1];
  if (!from || !to) return undefined;
  return segmentBetween(from, to);
}


function occupancyCount(world: SimWorld, segId: string): number {
  return (world.occupancy[segId] ?? []).length;
}

/** Block signalling: a train may enter a segment only if the entry signal is green and there is capacity. */
function canEnter(world: SimWorld, train: Train, seg: Segment): boolean {
  if (occupancyCount(world, seg.id) >= seg.capacity) return false;
  const entry = world.signals.find((s) => s.segmentId === seg.id && s.position < 0.2);
  if (!entry) return true;
  if (entry.held) return false;
  // any occupying train close to the entry end forces yellow/red behind it
  const occupants = world.occupancy[seg.id] ?? [];
  for (const oid of occupants) {
    const other = world.trains.find((t) => t.id === oid);
    if (other && other.progress < 0.25) return false;
  }
  return true;
}

function spawnIncident(world: SimWorld) {
  const running = world.trains.filter((t) => t.status === 'running' || t.status === 'dwelling');
  if (running.length === 0) return;
  const scenarioRate =
    world.scenario === 'storm' ? 0.02 : world.scenario === 'peak' ? 0.008 : world.scenario === 'holiday' ? 0.004 : 0.005;
  if (rng() > scenarioRate) return;

  const train = running[Math.floor(rng() * running.length)];
  const roll = rng();
  const seg = trainOnSegment(train);
  let incident: Incident;
  const iid = `INC-${String(world.nextIncidentId++).padStart(3, '0')}`;

  if (roll < 0.3 && seg) {
    const signal = world.signals.filter((s) => s.segmentId === seg.id)[Math.floor(rng() * 2)];
    if (signal) signal.held = true;
    incident = {
      id: iid,
      type: 'signal_failure',
      severity: 'major',
      status: 'active',
      title: `Signal failure on ${seg.name}`,
      description: `Entry signal ${signal?.id ?? seg.id} failed and is held at red. Trains are being held.`,
      trainId: null,
      stationId: null,
      segmentId: seg.id,
      startedAtS: world.clockS,
      resolvedAtS: null,
      delayMinutes: 4 + Math.floor(rng() * 8),
      signalId: signal?.id ?? null,
    };
  } else if (roll < 0.55) {
    incident = {
      id: iid,
      type: 'train_fault',
      severity: rng() < 0.25 ? 'critical' : 'major',
      status: 'active',
      title: `Train fault on ${train.serviceCode}`,
      description: `${train.id} reported a technical fault and is running at reduced speed.`,
      trainId: train.id,
      stationId: null,
      segmentId: seg?.id ?? null,
      startedAtS: world.clockS,
      resolvedAtS: null,
      delayMinutes: 3 + Math.floor(rng() * 10),
      signalId: null,
    };
    train.speedKmh = Math.min(train.speedKmh, 40);
    train.holdRemainingS = 180;
  } else if (roll < 0.8) {
    const st = stationById(train.route[train.legIndex]);
    incident = {
      id: iid,
      type: 'passenger_incident',
      severity: 'minor',
      status: 'investigating',
      title: `Passenger incident at ${st?.name ?? 'station'}`,
      description: `Staff are attending a passenger incident. Dwell times extended.`,
      trainId: null,
      stationId: st?.id ?? null,
      segmentId: null,
      startedAtS: world.clockS,
      resolvedAtS: null,
      delayMinutes: 2 + Math.floor(rng() * 5),
      signalId: null,
    };
    train.dwellRemainingS += 180;
  } else {
    incident = {
      id: iid,
      type: 'weather_disruption',
      severity: rng() < 0.3 ? 'major' : 'minor',
      status: 'active',
      title: 'Adverse weather warning',
      description: 'High winds or heavy rain are delaying services across the affected route.',
      trainId: null,
      stationId: null,
      segmentId: seg?.id ?? null,
      startedAtS: world.clockS,
      resolvedAtS: null,
      delayMinutes: 5 + Math.floor(rng() * 10),
      signalId: null,
    };
  }

  world.incidents.unshift(incident);
  pushEvent(world, 'incident', incident.title, train.id, incident.severity);
}

function resolveIncidents(world: SimWorld) {
  for (const inc of world.incidents) {
    if (inc.status === 'resolved') continue;
    const ageS = world.clockS - inc.startedAtS;
    const durationS = inc.delayMinutes * 60 * (world.scenario === 'storm' ? 1.5 : 1);
    if (ageS >= durationS) {
      inc.status = 'resolved';
      inc.resolvedAtS = world.clockS;
      if (inc.signalId) {
        const sig = world.signals.find((s) => s.id === inc.signalId);
        if (sig) sig.held = false;
      }
      pushEvent(world, 'resolution', `Resolved: ${inc.title}`, inc.trainId ?? undefined);
    }
  }
}

function advanceMaintenance(world: SimWorld) {
  for (const task of world.maintenance) {
    if (task.status === 'scheduled' && world.clockS >= task.startS) {
      task.status = 'in_progress';
      pushEvent(world, 'maintenance', `${task.assetName}: ${task.kind.replace('_', ' ')} started`);
      // segment works impose a temporary speed cap via occupancy-like pressure: nothing to do,
      // effects are reflected through random minor delays below.
    }
    if (task.status === 'in_progress' && world.clockS >= task.endS) {
      task.status = 'completed';
      pushEvent(world, 'maintenance', `${task.assetName}: works completed`);
    }
    if (task.status === 'scheduled' && world.clockS > task.endS) {
      task.status = 'overdue';
    }
  }
}

function stepTrain(world: SimWorld, train: Train, dtS: number) {
  if (train.cancelled) return;
  const seg = trainOnSegment(train);

  if (train.status === 'scheduled') {
    if (world.clockS >= train.scheduledDepartureS) {
      if (seg && !canEnter(world, train, seg)) {
        train.status = 'held';
        train.holdRemainingS = 30;
        pushEvent(world, 'hold', `${train.id} held before ${stationById(train.route[0])?.name}`, train.id);
        return;
      }
      train.status = 'running';
      train.actualDepartureS = world.clockS;
      train.delayS = Math.max(0, world.clockS - train.scheduledDepartureS);
      const tt = world.timetable.find((t) => t.trainId === train.id);
      if (tt) {
        tt.departureActualS = world.clockS;
        tt.status = 'running';
      }
      if (seg) (world.occupancy[seg.id] ??= []).push(train.id);
      pushEvent(world, 'departure', `${train.serviceCode} departed ${stationById(train.route[0])?.name}`, train.id);
    }
    return;
  }

  if (train.status === 'held') {
    train.holdRemainingS -= dtS;
    if (train.holdRemainingS <= 0 && seg) {
      if (canEnter(world, train, seg)) {
        train.status = 'running';
        train.actualDepartureS = world.clockS;
        train.delayS = Math.max(0, world.clockS - train.scheduledDepartureS);
        if (seg) (world.occupancy[seg.id] ??= []).push(train.id);
      } else {
        train.holdRemainingS = 30;
      }
    }
    return;
  }

  if (train.status === 'dwelling') {
    train.dwellRemainingS -= dtS;
    const nextSeg = (() => {
      const from = train.route[train.legIndex + 1];
      const to = train.route[train.legIndex + 2];
      return from && to ? segmentBetween(from, to) : undefined;
    })();
    if (train.dwellRemainingS <= 0) {
      if (nextSeg && !canEnter(world, train, nextSeg)) {
        train.holdRemainingS = 30;
        train.status = 'held';
        return;
      }
      train.legIndex += 1;
      train.progress = 0;
      train.status = 'running';
      if (nextSeg) (world.occupancy[nextSeg.id] ??= []).push(train.id);
    }
    return;
  }

  if (train.status === 'running' && seg) {
    const maintActive = world.maintenance.some(
      (m) => m.status === 'in_progress' && m.assetType === 'segment' && m.assetId === seg.id
    );
    const cap = maintActive ? seg.maxSpeedKmh * 0.4 : Math.min(seg.maxSpeedKmh, train.maxSpeedKmh);
    // accelerate / decelerate toward segment cap
    if (train.speedKmh < cap) train.speedKmh = Math.min(cap, train.speedKmh + 40 * dtS);
    else if (train.speedKmh > cap) train.speedKmh = Math.max(cap, train.speedKmh - 60 * dtS);

    const progDelta = (train.speedKmh * 1000 * dtS) / (seg.lengthKm * 1000 * 3600);
    train.progress += progDelta;

    // load drifts up from stations
    train.load = Math.min(1, train.load + 0.002 * dtS * (world.scenario === 'peak' ? 2 : 1));

    if (train.progress >= 1) {
      const arrivedAt = train.route[train.legIndex + 1];
      // release segment, stop at the station
      const occ = world.occupancy[seg.id] ?? [];
      const idx = occ.indexOf(train.id);
      if (idx >= 0) occ.splice(idx, 1);
      train.progress = 1;
      train.speedKmh = 0;
      train.status = 'dwelling';
      const dwell = (stationById(arrivedAt)?.dwellMin ?? 2) * 60;
      train.dwellRemainingS = dwell;
      pushEvent(world, 'arrival', `${train.serviceCode} arrived ${stationById(arrivedAt)?.name}`, train.id);

      if (train.legIndex + 1 >= train.route.length - 1) {
        train.status = 'arrived';
        train.actualArrivalS = world.clockS;
        train.delayS = Math.max(0, world.clockS - train.scheduledArrivalS);
        const tt = world.timetable.find((t) => t.trainId === train.id);
        if (tt) {
          tt.arrivalActualS = world.clockS;
          tt.delayMin = Math.round(train.delayS / 60);
          tt.status = 'arrived';
        }
        pushEvent(world, 'arrival', `${train.serviceCode} completed its service`, train.id);
      }
    }
  }
}

export function stepWorld(world: SimWorld, wallDtMs: number): SimWorld {
  if (!world.running) return world;
  const dtS = (wallDtMs / 1000) * world.speed;
  // sub-step for stability at high speeds
  const steps = Math.max(1, Math.ceil(dtS / 5));
  const sub = dtS / steps;
  for (let i = 0; i < steps; i++) {
    world.clockS += sub;
    for (const train of world.trains) stepTrain(world, train, sub);
    resolveIncidents(world);
    advanceMaintenance(world);
    spawnIncident(world);
    if (world.clockS > 26 * 3600) {
      world.running = false;
      break;
    }
  }
  return world;
}

export function computeStats(world: SimWorld): SimStats {
  const finished = world.trains.filter((t) => t.actualArrivalS !== null);
  const onTime = finished.filter((t) => t.delayS <= 300).length;
  const avgDelayMin =
    finished.length > 0 ? finished.reduce((acc, t) => acc + t.delayS, 0) / finished.length / 60 : 0;
  const activeTrains = world.trains.filter((t) => t.status === 'running' || t.status === 'dwelling' || t.status === 'held').length;
  const loads = world.trains.filter((t) => t.status === 'running' || t.status === 'dwelling');
  const avgLoad = loads.length > 0 ? loads.reduce((a, t) => a + t.load, 0) / loads.length : 0;
  const throughput = activeTrains;
  return {
    activeTrains,
    arrivedTrains: finished.length,
    onTimePercent: finished.length > 0 ? Math.round((onTime / finished.length) * 100) : 100,
    avgDelayMin: Math.round(avgDelayMin * 10) / 10,
    activeIncidents: world.incidents.filter((i) => i.status !== 'resolved').length,
    openMaintenance: world.maintenance.filter((m) => m.status === 'scheduled' || m.status === 'in_progress').length,
    greenSignals: world.signals.filter((s) => s.state === 'green' && !s.held).length,
    totalSignals: world.signals.length,
    avgLoad: Math.round(avgLoad * 100),
    networkThroughput: throughput,
  };
}

export function snapshot(world: SimWorld): SimSnapshot {
  // refresh visual signal states from occupancy
  for (const sig of world.signals) {
    const occ = world.occupancy[sig.segmentId] ?? [];
    if (sig.held) sig.state = 'red';
    else if (occ.length >= (SEGMENTS.find((s) => s.id === sig.segmentId)?.capacity ?? 1)) sig.state = 'red';
    else if (occ.some((oid) => (world.trains.find((t) => t.id === oid)?.progress ?? 1) < 0.3)) sig.state = 'yellow';
    else sig.state = 'green';
  }
  const occupancy: Record<string, number> = {};
  for (const [k, v] of Object.entries(world.occupancy)) occupancy[k] = v.length;
  return {
    clockS: world.clockS,
    speed: world.speed,
    scenario: world.scenario,
    running: world.running,
    trains: world.trains.map((t) => ({ ...t })),
    signals: world.signals.map((s) => ({ ...s })),
    segmentOccupancy: occupancy,
    stats: computeStats(world),
  };
}
