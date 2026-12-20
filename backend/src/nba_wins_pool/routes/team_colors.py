from fastapi import APIRouter, Response

from ..services.team_colors_service import get_matchup_colors, get_matchup_colors_debug

router = APIRouter(tags=["team-colors"])


# The colors are fixed in code, so browsers may keep them for a week; a deploy that changes one reaches
# everyone within that.
TEAM_COLORS_MAX_AGE_SECONDS = 7 * 24 * 60 * 60


@router.get("/team-colors")
def get_team_colors(response: Response) -> dict[str, dict[str, dict[str, str]]]:
    response.headers["Cache-Control"] = f"public, max-age={TEAM_COLORS_MAX_AGE_SECONDS}"
    return get_matchup_colors()


@router.get("/team-colors/debug")
def get_team_colors_debug() -> dict[str, dict[str, dict[str, str]]]:
    return get_matchup_colors_debug()
