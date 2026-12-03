import { supabase } from './supabase';
import type { Incident, MaintenanceTask, SimSnapshot, TimetableEntry } from '@/sim/types';

export interface SavedRun {
  id: string;
  label: string;
  scenario: string;
  speed: number;
  clock_seconds: number;
  created_at: string;
}

export const persistence = {
  async saveRun(label: string, snap: SimSnapshot): Promise<string | null> {
    try {
      const { data, error } = await supabase
        .from('sim_states')
        .insert({
          label,
          scenario: snap.scenario,
          speed: snap.speed,
          clock_seconds: snap.clockS,
          snapshot: snap as unknown as Record<string, unknown>,
        })
        .select('id')
        .maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    } catch (err) {
      console.warn('saveRun failed', err);
      return null;
    }
  },

  async listRuns(): Promise<SavedRun[]> {
    try {
      const { data, error } = await supabase
        .from('sim_states')
        .select('id, label, scenario, speed, clock_seconds, created_at')
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    } catch (err) {
      console.warn('listRuns failed', err);
      return [];
    }
  },

  async saveIncidents(runId: string | null, incidents: Incident[]): Promise<void> {
    if (incidents.length === 0) return;
    try {
      const rows = incidents.slice(0, 50).map((i) => ({
        sim_state_id: runId,
        type: i.type,
        severity: i.severity,
        status: i.status,
        train_id: i.trainId,
        station_id: i.stationId,
        segment_id: i.segmentId,
        title: i.title,
        description: i.description,
      }));
      const { error } = await supabase.from('incidents').insert(rows);
      if (error) throw error;
    } catch (err) {
      console.warn('saveIncidents failed', err);
    }
  },

  async saveTimetable(runId: string | null, entries: TimetableEntry[]): Promise<void> {
    if (entries.length === 0) return;
    try {
      const rows = entries.map((t) => ({
        sim_state_id: runId,
        train_id: t.trainId,
        service_code: t.serviceCode,
        origin_station: t.originStation,
        destination_station: t.destinationStation,
        departure_scheduled_s: t.departureScheduledS,
        arrival_scheduled_s: t.arrivalScheduledS,
        departure_actual_s: t.departureActualS,
        arrival_actual_s: t.arrivalActualS,
        delay_min: t.delayMin,
        status: t.status,
      }));
      const { error } = await supabase.from('timetable_entries').insert(rows);
      if (error) throw error;
    } catch (err) {
      console.warn('saveTimetable failed', err);
    }
  },

  async listMaintenance(): Promise<MaintenanceTask[]> {
    try {
      const { data, error } = await supabase
        .from('maintenance_tasks')
        .select('*')
        .order('scheduled_start', { ascending: true })
        .limit(50);
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        assetType: row.asset_type,
        assetId: row.asset_id,
        assetName: row.asset_name,
        kind: row.kind,
        status: row.status,
        priority: row.priority,
        startS: new Date(row.scheduled_start).getTime() / 1000,
        endS: new Date(row.scheduled_end).getTime() / 1000,
        notes: row.notes,
      }));
    } catch (err) {
      console.warn('listMaintenance failed', err);
      return [];
    }
  },
};
