export type StageId =
  | 'stage-1-network'
  | 'stage-2-concurrency'
  | 'stage-3-cache'
  | 'stage-4-database'
  | 'stage-5-infra';

export interface StageDefinition {
  id: StageId;
  order: number;
  shortTitle: string;
  title: string;
  domain: string;
  summary: string;
  status: 'available' | 'coming-soon';
}
