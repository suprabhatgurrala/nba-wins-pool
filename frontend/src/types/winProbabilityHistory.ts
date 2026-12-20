import type { WinsRaceMilestone } from '@/types/pool'

export interface WinProbabilityHistory {
  rosters: { id: string; name: string }[]
  timestamps: number[]
  series: Record<string, (number | null)[]>
  /** Each roster's expected wins (Sim) at the same timestamps, by roster id; absent from older backends. */
  expected_wins?: Record<string, (number | null)[]>
  milestones: WinsRaceMilestone[]
}
