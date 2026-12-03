export type Scenario = 'normal' | 'peak' | 'storm' | 'holiday';

export type SignalState = 'green' | 'yellow' | 'red';

export type TrainStatus =
  | 'scheduled'
  | 'running'
  | 'dwelling'
  | 'held'
  | 'delayed'
  | 'arrived'
  | 'cancelled'
  | 'out_of_service';

export type TrainClass = 'express' | 'regional' | 'freight';

export type IncidentType =
  | 'signal_failure'
  | 'points_failure'
  | 'track_defect'
  | 'train_fault'
  | 'passenger_incident'
  | 'weather_disruption';

export type IncidentSeverity = 'minor' | 'major' | 'critical';

export type IncidentStatus = 'active' | 'investigating' | 'resolved';

export type MaintenanceKind =
  | 'inspection'
  | 'track_renewal'
  | 'signal_repair'
  | 'rolling_stock'
  | 'overhead_line';

export type MaintenanceStatus = 'scheduled' | 'in_progress' | 'completed' | 'overdue';

export type MaintenancePriority = 'routine' | 'elevated' | 'urgent';

export interface Station {
  id: string;
  name: string;
  /** normalised position on the map, 0..1 */
  x: number;
  y: number;
  platforms: number;
  /** minutes a train typically dwells here */
  dwellMin: number;
  hub: boolean;
}

export interface Segment {
  id: string;
  name: string;
  fromStation: string;
  toStation: string;
  /** km */
  lengthKm: number;
  maxSpeedKmh: number;
  /** trains allowed on the segment at once (block sections) */
  capacity: number;
}

export interface Signal {
  id: string;
  segmentId: string;
  /** 0..1 position along the segment */
  position: number;
  state: SignalState;
  /** set when a signaller or incident forces red */
  held: boolean;
}

export interface Train {
  id: string;
  serviceCode: string;
  name: string;
  trainClass: TrainClass;
  route: string[];
  /** index into route of the next station */
  legIndex: number;
  /** 0..1 progress along the current segment */
  progress: number;
  speedKmh: number;
  maxSpeedKmh: number;
  status: TrainStatus;
  /** seconds remaining of current dwell */
  dwellRemainingS: number;
  scheduledDepartureS: number;
  scheduledArrivalS: number;
  actualDepartureS: number | null;
  actualArrivalS: number | null;
  /** accumulated delay in seconds */
  delayS: number;
  /** passenger load 0..1 */
  load: number;
  /** seconds until it may enter the next segment (signalling hold) */
  holdRemainingS: number;
  cancelled: boolean;
}

export interface Incident {
  id: string;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  description: string;
  trainId: string | null;
  stationId: string | null;
  segmentId: string | null;
  /** sim clock seconds when it started */
  startedAtS: number;
  resolvedAtS: number | null;
  /** seconds of simulated delay applied to affected trains */
  delayMinutes: number;
  /** for signal failures: the signal forced to red */
  signalId: string | null;
}

export interface MaintenanceTask {
  id: string;
  assetType: 'station' | 'segment' | 'train';
  assetId: string;
  assetName: string;
  kind: MaintenanceKind;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  /** sim clock window */
  startS: number;
  endS: number;
  notes: string;
}

export interface TimetableEntry {
  id: string;
  trainId: string;
  serviceCode: string;
  originStation: string;
  destinationStation: string;
  departureScheduledS: number;
  arrivalScheduledS: number;
  departureActualS: number | null;
  arrivalActualS: number | null;
  delayMin: number;
  status: TrainStatus;
}

export interface SimStats {
  activeTrains: number;
  arrivedTrains: number;
  onTimePercent: number;
  avgDelayMin: number;
  activeIncidents: number;
  openMaintenance: number;
  greenSignals: number;
  totalSignals: number;
  avgLoad: number;
  networkThroughput: number;
}

export interface SimSnapshot {
  clockS: number;
  speed: number;
  scenario: Scenario;
  running: boolean;
  trains: Train[];
  signals: Signal[];
  segmentOccupancy: Record<string, number>;
  stats: SimStats;
}

export interface SimEvent {
  id: string;
  atS: number;
  kind: 'departure' | 'arrival' | 'incident' | 'resolution' | 'hold' | 'maintenance';
  message: string;
  trainId?: string;
  severity?: IncidentSeverity;
}
