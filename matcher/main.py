"""
Cruze Matcher Service
FastAPI microservice that ranks available trips for a rider.

Scoring is based on:
  - pickup_miles:  distance from rider's origin to trip's origin
  - detour_miles:  extra miles driver adds to pick up the rider
  - score:         weighted combination (lower = better match)
"""

import math
import logging
from typing import List, Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── Logging ────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)s  %(name)s – %(message)s",
)
logger = logging.getLogger("cruze-matcher")

# ── FastAPI app ────────────────────────────────────────────
app = FastAPI(
    title="Cruze Matcher",
    description="Ranks trips for riders based on pickup proximity and driver detour.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic models ────────────────────────────────────────

class TripInput(BaseModel):
    id: str
    from_lat: float
    from_lng: float
    to_lat: float
    to_lng: float
    depart_time: str
    seats_available: int
    distance_miles: Optional[float] = None
    duration_minutes: Optional[int] = None


class RankRequest(BaseModel):
    rider_lat: float
    rider_lng: float
    trips: List[TripInput]


class RankedTrip(BaseModel):
    id: str
    pickup_miles: float
    detour_miles: float
    score: float
    eta_minutes: int


class RankResponse(BaseModel):
    ranked_trips: List[RankedTrip]


# ── Math helpers ───────────────────────────────────────────

def haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """
    Return the great-circle distance in miles between two coordinates.

    Uses the Haversine formula with Earth radius = 3958.8 miles.
    Returns 0.0 when both points are identical.
    """
    if lat1 == lat2 and lng1 == lng2:
        return 0.0

    R = 3958.8  # Earth radius in miles
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


def calculate_detour(
    driver_origin: tuple,
    driver_dest: tuple,
    rider_origin: tuple,
) -> float:
    """
    Estimate how many extra miles the driver must travel to pick up the rider.

    detour = distance(driver_origin → rider_origin → driver_dest)
           - distance(driver_origin → driver_dest)

    Always returns a non-negative value (≥ 0).
    """
    direct = haversine(*driver_origin, *driver_dest)
    with_pickup = haversine(*driver_origin, *rider_origin) + haversine(*rider_origin, *driver_dest)
    return max(0.0, with_pickup - direct)


# ── Core ranking logic ─────────────────────────────────────

PICKUP_WEIGHT = 0.4
DETOUR_WEIGHT = 0.6
ASSUMED_SPEED_MPH = 30.0  # for ETA estimation


def rank_trips(rider_lat: float, rider_lng: float, trips: List[TripInput]) -> List[RankedTrip]:
    """
    Rank a list of trips for a given rider.

    Steps:
      1. Compute raw pickup_miles and detour_miles for each trip.
      2. Normalise both metrics to [0, 1] within this batch.
      3. Score = PICKUP_WEIGHT * norm_pickup + DETOUR_WEIGHT * norm_detour.
      4. Sort ascending (lowest score = best match).

    If there is only one trip or all values are equal, score defaults to 0.0.
    """
    if not trips:
        return []

    rider_origin = (rider_lat, rider_lng)
    raw: List[dict] = []

    for trip in trips:
        driver_origin = (trip.from_lat, trip.from_lng)
        driver_dest = (trip.to_lat, trip.to_lng)

        pickup_miles = haversine(*rider_origin, *driver_origin)
        detour_miles = calculate_detour(driver_origin, driver_dest, rider_origin)

        raw.append(
            {
                "id": trip.id,
                "pickup_miles": round(pickup_miles, 3),
                "detour_miles": round(detour_miles, 3),
            }
        )

    # Normalise pickup_miles
    max_pickup = max(r["pickup_miles"] for r in raw)
    max_detour = max(r["detour_miles"] for r in raw)

    results: List[RankedTrip] = []
    for r in raw:
        norm_pickup = r["pickup_miles"] / max_pickup if max_pickup > 0 else 0.0
        norm_detour = r["detour_miles"] / max_detour if max_detour > 0 else 0.0
        score = round(PICKUP_WEIGHT * norm_pickup + DETOUR_WEIGHT * norm_detour, 4)

        eta_minutes = int((r["pickup_miles"] / ASSUMED_SPEED_MPH) * 60)

        results.append(
            RankedTrip(
                id=r["id"],
                pickup_miles=r["pickup_miles"],
                detour_miles=r["detour_miles"],
                score=score,
                eta_minutes=eta_minutes,
            )
        )

    # Sort by score ascending (best match first)
    results.sort(key=lambda x: x.score)

    logger.info(
        "Ranked %d trips for rider at (%.4f, %.4f)", len(results), rider_lat, rider_lng
    )
    return results


# ── Routes ─────────────────────────────────────────────────

@app.get("/health")
def health():
    """Health check – used by Docker and load balancers."""
    return {"status": "ok", "service": "cruze-matcher"}


@app.post("/rank", response_model=RankResponse)
def rank(req: RankRequest) -> RankResponse:
    """
    Rank trips for a rider.

    Accepts a list of candidate trips and the rider's current coordinates.
    Returns the same trips sorted by match quality with scoring breakdown.
    """
    ranked = rank_trips(req.rider_lat, req.rider_lng, req.trips)
    return RankResponse(ranked_trips=ranked)
