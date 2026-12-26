/**
 * Loads the pool history once per pool, shared by the Pool tab and the roster page. One request:
 * each season's standings carry every roster's record, rank and teams, so each roster's history is
 * rebuilt here rather than fetched on its own.
 */
import { computed, ref, watch, type Ref } from 'vue'
import type { ParticipantHistory, PoolHistory } from '@/types/poolHistory'
import { archiveSeasons, careers, champions, isFirstSeason, records } from '@/v2/utils/poolArchive'

interface Loaded {
  history: PoolHistory
  rosters: ParticipantHistory[]
}

const cache = new Map<string, Promise<Loaded>>()

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

/** Each drafted roster's seasons, most recent first, from the seasons' standings. */
function rosterHistories(history: PoolHistory): ParticipantHistory[] {
  const byName = new Map<string, ParticipantHistory>(
    history.participants.map((p) => [p.name, { name: p.name, seasons: [], blurb: null }]),
  )
  for (const season of history.seasons) {
    for (const r of season.standings) {
      byName.get(r.name)?.seasons.push({
        season: season.season,
        wins: r.wins,
        losses: r.losses,
        rank: r.rank,
        rank_tied: r.rank !== null && season.standings.some((o) => o !== r && o.rank === r.rank),
        in_progress: season.in_progress,
        teams: r.teams,
      })
    }
  }
  return [...byName.values()]
}

function load(slug: string): Promise<Loaded> {
  let p = cache.get(slug)
  if (!p) {
    p = getJson<PoolHistory>(`/api/pools/slug/${encodeURIComponent(slug)}/history`).then(
      (history) => ({ history, rosters: rosterHistories(history) }),
    )
    // A failed load is retried next time rather than cached
    p.catch(() => cache.delete(slug))
    cache.set(slug, p)
  }
  return p
}

export function usePoolArchive(slug: Ref<string>) {
  const data = ref<Loaded | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(false)

  watch(
    slug,
    async (s) => {
      if (!s) return
      loading.value = true
      error.value = null
      try {
        const loaded = await load(s)
        if (slug.value === s) data.value = loaded
      } catch (e) {
        if (slug.value === s)
          error.value = e instanceof Error ? e.message : 'Failed to load history'
      } finally {
        if (slug.value === s) loading.value = false
      }
    },
    { immediate: true },
  )

  const seasons = computed(() =>
    data.value ? archiveSeasons(data.value.history, data.value.rosters) : [],
  )
  return {
    data,
    error,
    loading,
    seasons,
    firstSeason: computed(() => !!data.value && isFirstSeason(seasons.value)),
    champions: computed(() => (data.value ? champions(data.value.history) : [])),
    careers: computed(() => (data.value ? careers(data.value.history) : [])),
    records: computed(() => (data.value ? records(seasons.value, data.value.rosters) : [])),
    rosterHistory: (name: string) => data.value?.rosters.find((r) => r.name === name),
    normalized: computed(() => data.value?.history.wins_normalized ?? false),
    baselineTeams: computed(() => data.value?.history.baseline_team_count ?? null),
  }
}
