/** NBA's fallback logo, for a team the API gives no logo for. */
const FALLBACK_LOGO = 'https://cdn.nba.com/logos/nba/fallback.svg'

/** A team's logo: the cdn.nba.com URL the API gives, as the classic pages use it. */
export function teamLogo(url: string | null | undefined): string {
  return url || FALLBACK_LOGO
}
