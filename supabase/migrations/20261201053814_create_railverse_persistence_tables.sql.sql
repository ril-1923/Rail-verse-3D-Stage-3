/*
# RailVerse 3D Stage 3 - persistence tables

1. New Tables
- `sim_states`            one persisted simulation snapshot per run; holds scenario/speed and JSONB snapshot of the whole sim.
- `incidents`             incident log: type, severity, status, train/station/segment references, description, timestamps.
- `maintenance_tasks`     scheduled/active maintenance: asset type (station/segment/train), status, priority, window, notes.
- `timetable_entries`     scheduled service entries: train, origin/destination stations, planned vs actual times, delay minutes, status.
2. Security
- RLS enabled on all four tables.
- Single-tenant, no sign-in: all policies target `anon, authenticated` with USING/WITH CHECK (true) because the data is intentionally shared.
- Grants: SELECT/INSERT/UPDATE/DELETE to anon + authenticated on all tables (plus service_role SELECT/UPDATE on sim_states and timetable_entries for the persistence layer).
3. Notes
- Idempotent: IF NOT EXISTS everywhere, policies dropped before create.
- No auth flow exists; app runs as anon.
*/

CREATE TABLE IF NOT EXISTS sim_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL DEFAULT 'autosave',
  scenario text NOT NULL DEFAULT 'normal',
  speed real NOT NULL DEFAULT 1,
  clock_seconds real NOT NULL DEFAULT 0,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sim_state_id uuid REFERENCES sim_states(id) ON DELETE SET NULL,
  type text NOT NULL,
  severity text NOT NULL DEFAULT 'minor',
  status text NOT NULL DEFAULT 'active',
  train_id text,
  station_id text,
  segment_id text,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_type text NOT NULL,
  asset_id text NOT NULL,
  asset_name text NOT NULL,
  kind text NOT NULL DEFAULT 'inspection',
  status text NOT NULL DEFAULT 'scheduled',
  priority text NOT NULL DEFAULT 'routine',
  scheduled_start timestamptz NOT NULL DEFAULT now(),
  scheduled_end timestamptz NOT NULL DEFAULT now(),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS timetable_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sim_state_id uuid REFERENCES sim_states(id) ON DELETE SET NULL,
  train_id text NOT NULL,
  service_code text NOT NULL,
  origin_station text NOT NULL,
  destination_station text NOT NULL,
  departure_scheduled_s real NOT NULL,
  arrival_scheduled_s real NOT NULL,
  departure_actual_s real,
  arrival_actual_s real,
  delay_min real NOT NULL default 0,
  status text NOT NULL DEFAULT 'scheduled',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE sim_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_entries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON sim_states TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON incidents TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON maintenance_tasks TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON timetable_entries TO anon, authenticated;
GRANT SELECT, UPDATE ON sim_states TO service_role;
GRANT SELECT, INSERT, UPDATE ON timetable_entries TO service_role;

DROP POLICY IF EXISTS "sim_states_read" ON sim_states;
CREATE POLICY "sim_states_read" ON sim_states FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "sim_states_write" ON sim_states;
CREATE POLICY "sim_states_write" ON sim_states FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "sim_states_update" ON sim_states;
CREATE POLICY "sim_states_update" ON sim_states FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "sim_states_delete" ON sim_states;
CREATE POLICY "sim_states_delete" ON sim_states FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "incidents_read" ON incidents;
CREATE POLICY "incidents_read" ON incidents FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "incidents_write" ON incidents;
CREATE POLICY "incidents_write" ON incidents FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "incidents_update" ON incidents;
CREATE POLICY "incidents_update" ON incidents FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "incidents_delete" ON incidents;
CREATE POLICY "incidents_delete" ON incidents FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "maintenance_read" ON maintenance_tasks;
CREATE POLICY "maintenance_read" ON maintenance_tasks FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "maintenance_write" ON maintenance_tasks;
CREATE POLICY "maintenance_write" ON maintenance_tasks FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "maintenance_update" ON maintenance_tasks;
CREATE POLICY "maintenance_update" ON maintenance_tasks FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "maintenance_delete" ON maintenance_tasks;
CREATE POLICY "maintenance_delete" ON maintenance_tasks FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "timetable_read" ON timetable_entries;
CREATE POLICY "timetable_read" ON timetable_entries FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "timetable_write" ON timetable_entries;
CREATE POLICY "timetable_write" ON timetable_entries FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "timetable_update" ON timetable_entries;
CREATE POLICY "timetable_update" ON timetable_entries FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "timetable_delete" ON timetable_entries;
CREATE POLICY "timetable_delete" ON timetable_entries FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_tasks (status);
CREATE INDEX IF NOT EXISTS idx_timetable_train ON timetable_entries (train_id);
