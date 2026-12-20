from fastapi import APIRouter

from .auction_bids import router as auction_bids_router
from .auction_lots import router as auction_lots_router
from .auction_participants import router as auction_participants_router
from .auctions import router as auctions_router
from .discord import router as discord_router
from .games import router as games_router
from .health import router as health_router
from .pool_seasons import router as pool_seasons_router
from .pools import router as pools_router
from .roster_slots import router as roster_slots_router
from .rosters import router as rosters_router
from .social import router as social_router
from .sse import router as sse_router
from .team_colors import router as team_colors_router
from .teams import router as teams_router

# register routers here
api_router = APIRouter(prefix="/api")
api_router.include_router(pools_router)
api_router.include_router(pool_seasons_router)
api_router.include_router(rosters_router)
api_router.include_router(auctions_router)
api_router.include_router(auction_participants_router)
api_router.include_router(auction_lots_router)
api_router.include_router(auction_bids_router)
api_router.include_router(roster_slots_router)
api_router.include_router(teams_router)
api_router.include_router(team_colors_router)
api_router.include_router(discord_router)
api_router.include_router(games_router)

internal_router = APIRouter(prefix="/internal", tags=["internal"])
internal_router.include_router(health_router)
internal_router.include_router(sse_router)

app_router = APIRouter()
app_router.include_router(api_router)
app_router.include_router(internal_router)
# Public routes for social crawlers. Registered on app_router (no prefix) so
# they take precedence over the SPA static mount, which is added last.
app_router.include_router(social_router)
