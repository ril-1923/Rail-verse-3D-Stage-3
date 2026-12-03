import type { Segment, Signal, Station } from './types';

/**
 * Railway network model: 12 stations over 3 lines (North, Coast, Valley).
 * Positions are normalised 0..1 for the canvas map.
 */
export const STATIONS: Station[] = [
  { id: 'ctr', name: 'Central', x: 0.5, y: 0.52, platforms: 12, dwellMin: 3, hub: true },
  { id: 'nrt', name: 'Northgate', x: 0.5, y: 0.14, platforms: 6, dwellMin: 2, hub: true },
  { id: 'asv', name: 'Ashvale', x: 0.32, y: 0.28, platforms: 4, dwellMin: 2, hub: false },
  { id: 'brk', name: 'Birchwood', x: 0.68, y: 0.28, platforms: 4, dwellMin: 2, hub: false },
  { id: 'hvn', name: 'Havenport', x: 0.16, y: 0.52, platforms: 6, dwellMin: 3, hub: true },
  { id: 'mrd', name: 'Mereden', x: 0.84, y: 0.52, platforms: 6, dwellMin: 3, hub: true },
  { id: 'ckb', name: 'Coalbrook', x: 0.26, y: 0.76, platforms: 4, dwellMin: 2, hub: false },
  { id: 'flg', name: 'Fallowgate', x: 0.74, y: 0.76, platforms: 4, dwellMin: 2, hub: false },
  { id: 'sth', name: 'Southbay', x: 0.5, y: 0.9, platforms: 8, dwellMin: 3, hub: true },
  { id: 'wld', name: 'Woldham', x: 0.42, y: 0.4, platforms: 2, dwellMin: 1, hub: false },
  { id: 'gld', name: 'Goldmoor', x: 0.58, y: 0.4, platforms: 2, dwellMin: 1, hub: false },
  { id: 'kst', name: 'Kestrel Halt', x: 0.36, y: 0.62, platforms: 2, dwellMin: 1, hub: false },
];

export const SEGMENTS: Segment[] = [
  // North line
  { id: 'n1', name: 'Central–Woldham', fromStation: 'ctr', toStation: 'wld', lengthKm: 9, maxSpeedKmh: 140, capacity: 3 },
  { id: 'n2', name: 'Woldham–Ashvale', fromStation: 'wld', toStation: 'asv', lengthKm: 14, maxSpeedKmh: 160, capacity: 3 },
  { id: 'n3', name: 'Ashvale–Northgate', fromStation: 'asv', toStation: 'nrt', lengthKm: 18, maxSpeedKmh: 160, capacity: 3 },
  // North-east branch
  { id: 'n4', name: 'Central–Goldmoor', fromStation: 'ctr', toStation: 'gld', lengthKm: 9, maxSpeedKmh: 140, capacity: 3 },
  { id: 'n5', name: 'Goldmoor–Birchwood', fromStation: 'gld', toStation: 'brk', lengthKm: 14, maxSpeedKmh: 160, capacity: 2 },
  { id: 'n6', name: 'Birchwood–Northgate', fromStation: 'brk', toStation: 'nrt', lengthKm: 18, maxSpeedKmh: 160, capacity: 3 },
  // Coast line (west)
  { id: 'c1', name: 'Central–Kestrel Halt', fromStation: 'ctr', toStation: 'kst', lengthKm: 11, maxSpeedKmh: 120, capacity: 3 },
  { id: 'c2', name: 'Kestrel Halt–Coalbrook', fromStation: 'kst', toStation: 'ckb', lengthKm: 12, maxSpeedKmh: 120, capacity: 2 },
  { id: 'c3', name: 'Coalbrook–Havenport', fromStation: 'ckb', toStation: 'hvn', lengthKm: 16, maxSpeedKmh: 140, capacity: 2 },
  // Valley line (east)
  { id: 'v1', name: 'Central–Mereden', fromStation: 'ctr', toStation: 'mrd', lengthKm: 17, maxSpeedKmh: 160, capacity: 3 },
  { id: 'v2', name: 'Mereden–Fallowgate', fromStation: 'mrd', toStation: 'flg', lengthKm: 13, maxSpeedKmh: 140, capacity: 2 },
  { id: 'v3', name: 'Fallowgate–Southbay', fromStation: 'flg', toStation: 'sth', lengthKm: 15, maxSpeedKmh: 140, capacity: 2 },
  // South coast (west)
  { id: 'c4', name: 'Central–Southbay express', fromStation: 'ctr', toStation: 'sth', lengthKm: 28, maxSpeedKmh: 200, capacity: 2 },
  { id: 'c5', name: 'Havenport–Coalbrook', fromStation: 'hvn', toStation: 'ckb', lengthKm: 16, maxSpeedKmh: 140, capacity: 2 },
  { id: 'v4', name: 'Central–Fallowgate', fromStation: 'ctr', toStation: 'flg', lengthKm: 24, maxSpeedKmh: 160, capacity: 2 },
];

/** Adjacency: station id -> outgoing segments */
export function segmentsFrom(stationId: string): Segment[] {
  return SEGMENTS.filter((s) => s.fromStation === stationId);
}

export function segmentsTo(stationId: string): Segment[] {
  return SEGMENTS.filter((s) => s.toStation === stationId);
}

export function segmentBetween(from: string, to: string): Segment | undefined {
  return SEGMENTS.find(
    (s) => (s.fromStation === from && s.toStation === to) || (s.fromStation === to && s.toStation === from)
  );
}

export function stationById(id: string): Station | undefined {
  return STATIONS.find((s) => s.id === id);
}

export function stationName(id: string): string {
  return stationById(id)?.name ?? id;
}

/** Two signals per segment, at entry and mid-point, per direction of travel. */
export function buildSignals(): Signal[] {
  const signals: Signal[] = [];
  for (const seg of SEGMENTS) {
    signals.push({
      id: `${seg.id}-a`,
      segmentId: seg.id,
      position: 0.08,
      state: 'green',
      held: false,
    });
    signals.push({
      id: `${seg.id}-b`,
      segmentId: seg.id,
      position: 0.5,
      state: 'green',
      held: false,
    });
  }
  return signals;
}

/** Routes as ordered station ids, forward and return. */
export const LINE_ROUTES: { id: string; name: string; color: string; stations: string[] }[] = [
  { id: 'north', name: 'North Line', color: '#38bdf8', stations: ['hvn', 'ckb', 'kst', 'ctr', 'wld', 'asv', 'nrt'] },
  { id: 'coast', name: 'Coast Line', color: '#f59e0b', stations: ['nrt', 'brk', 'gld', 'ctr', 'kst', 'ckb', 'hvn'] },
  { id: 'valley', name: 'Valley Line', color: '#34d399', stations: ['hvn', 'ckb', 'sth', 'flg', 'mrd', 'ctr', 'gld', 'brk', 'nrt'] },
];
