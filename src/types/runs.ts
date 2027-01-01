export interface RecordedRun {
  id: string;
  created_at: string;
  engine_version: string;
  scenario: Record<string, unknown>;
  parameters: Record<string, unknown>;
  seed: number | null;
  result: Record<string, unknown>;
  replay_of: string | null;
}
