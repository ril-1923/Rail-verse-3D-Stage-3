import { LINE_ROUTES, SEGMENTS } from './network';
import type { Scenario, TimetableEntry, Train, TrainClass } from './types';

export const DAY_START_S = 6 * 3600; // services start at 06:00
export const DAY_END_S = 23 * 3600; // last services by 23:00

const CLASS_BY_LINE: Record<string, TrainClass> = {
  north: 'regional',
  coast: 'regional',
  valley: 'express',
};

const CLASS_SPEED: Record<TrainClass, number> = {
  express: 160,
  regional: 120,
  freight: 80,
};

function rand(seed: { n: number }): number {
  // deterministic-ish pseudo random so reloads look stable per seed step
  seed.n = (seed.n * 9301 + 49297) % 233280;
  return seed.n / 233280;
}

function routeForLine(lineId: string): string[] {
  const line = LINE_ROUTES.find((l) => l.id === lineId)!;
  // run the line, then run it back
  return [...line.stations, ...[...line.stations].slice(1, -1).reverse()];
}

function routeLegs(route: string[]): { from: string; to: string }[] {
  const legs: { from: string; to: string }[] = [];
  for (let i = 0; i < route.length - 1; i++) {
    legs.push({ from: route[i], to: route[i + 1] });
  }
  return legs;
}

function legSeconds(from: string, to: string, trainClass: TrainClass, scenario: Scenario): number {
  const seg = SEGMENTS.find(
    (s) => (s.fromStation === from && s.toStation === to) || (s.fromStation === to && s.toStation === from)
  );
  if (!seg) return 600;
  const speedFactor = scenario === 'storm' ? 0.55 : scenario === 'peak' ? 0.85 : 1;
  const effSpeed = Math.min(seg.maxSpeedKmh, CLASS_SPEED[trainClass]) * speedFactor;
  return Math.max(120, (seg.lengthKm / effSpeed) * 3600);
}

export interface FleetPlan {
  trains: Train[];
  timetable: TimetableEntry[];
}

export function generateFleet(scenario: Scenario): FleetPlan {
  const seed = { n: scenario === 'peak' ? 7331 : scenario === 'storm' ? 4177 : 90210 };
  const trains: Train[] = [];
  const timetable: TimetableEntry[] = [];

  const headwayS = scenario === 'peak' ? 8 * 60 : scenario === 'holiday' ? 16 * 60 : 12 * 60;
  const lines = LINE_ROUTES;

  lines.forEach((line, li) => {
    const route = routeForLine(line.id);
    const legs = routeLegs(route);
    const trainClass = CLASS_BY_LINE[line.id] ?? 'regional';
    const count = line.id === 'valley' ? 5 : 4;

    for (let k = 0; k < count; k++) {
      const offsetS = Math.round(rand(seed) * 1200) + li * 90 + k * headwayS;
      const departureS = DAY_START_S + offsetS;
      const id = `${line.id.slice(0, 2).toUpperCase()}-${String(101 + k + li * 10)}`;
      let arrivalS = departureS;
      for (const leg of legs) arrivalS += legSeconds(leg.from, leg.to, trainClass, scenario) + 120;

      const train: Train = {
        id,
        serviceCode: `${line.name.split(' ')[0].toUpperCase()} ${2100 + k * 7 + li * 3}`,
        name: `${line.name} ${k + 1}`,
        trainClass,
        route,
        legIndex: 0,
        progress: 0,
        speedKmh: 0,
        maxSpeedKmh: CLASS_SPEED[trainClass],
        status: 'scheduled',
        dwellRemainingS: 0,
        scheduledDepartureS: departureS,
        scheduledArrivalS: arrivalS,
        actualDepartureS: null,
        actualArrivalS: null,
        delayS: 0,
        load: 0.2 + rand(seed) * 0.5,
        holdRemainingS: 0,
        cancelled: false,
      };
      trains.push(train);

      timetable.push({
        id: `${id}-tt`,
        trainId: id,
        serviceCode: train.serviceCode,
        originStation: route[0],
        destinationStation: route[route.length - 1],
        departureScheduledS: departureS,
        arrivalScheduledS: arrivalS,
        departureActualS: null,
        arrivalActualS: null,
        delayMin: 0,
        status: 'scheduled',
      });
    }
  });

  trains.sort((a, b) => a.scheduledDepartureS - b.scheduledDepartureS);
  return { trains, timetable };
}
