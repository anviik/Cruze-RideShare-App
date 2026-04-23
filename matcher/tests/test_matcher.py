"""
Pytest test suite for the Cruze Matcher service.
Tests both the pure math functions and the FastAPI endpoints.
"""
import math
import pytest
from fastapi.testclient import TestClient

from main import app, haversine, calculate_detour, rank_trips, TripInput

client = TestClient(app)


# ─────────────────────────────────────────────────────────────
# Fixtures
# ─────────────────────────────────────────────────────────────

def make_trip(
    id: str,
    from_lat: float,
    from_lng: float,
    to_lat: float,
    to_lng: float,
    seats: int = 2,
) -> TripInput:
    return TripInput(
        id=id,
        from_lat=from_lat,
        from_lng=from_lng,
        to_lat=to_lat,
        to_lng=to_lng,
        depart_time="2024-06-15T08:00:00Z",
        seats_available=seats,
    )


# Stanford area coords
STANFORD_LAT, STANFORD_LNG = 37.4275, -122.1697
SF_LAT, SF_LNG = 37.7749, -122.4194
SAN_JOSE_LAT, SAN_JOSE_LNG = 37.3382, -121.8863


# ─────────────────────────────────────────────────────────────
# Unit tests – haversine
# ─────────────────────────────────────────────────────────────

class TestHaversine:
    def test_same_point_is_zero(self):
        assert haversine(37.0, -122.0, 37.0, -122.0) == 0.0

    def test_known_distance_sf_to_la(self):
        # SF to LA is roughly 347 miles
        la_lat, la_lng = 34.0522, -118.2437
        dist = haversine(SF_LAT, SF_LNG, la_lat, la_lng)
        assert 340 <= dist <= 360, f"SF→LA should be ~347 miles, got {dist:.1f}"

    def test_known_distance_sf_to_stanford(self):
        # SF to Stanford is roughly 28 miles
        dist = haversine(SF_LAT, SF_LNG, STANFORD_LAT, STANFORD_LNG)
        assert 25 <= dist <= 32, f"SF→Stanford should be ~28 miles, got {dist:.1f}"

    def test_symmetry(self):
        d1 = haversine(SF_LAT, SF_LNG, STANFORD_LAT, STANFORD_LNG)
        d2 = haversine(STANFORD_LAT, STANFORD_LNG, SF_LAT, SF_LNG)
        assert abs(d1 - d2) < 0.0001

    def test_positive_value(self):
        dist = haversine(0.0, 0.0, 1.0, 1.0)
        assert dist > 0


# ─────────────────────────────────────────────────────────────
# Unit tests – calculate_detour
# ─────────────────────────────────────────────────────────────

class TestCalculateDetour:
    def test_rider_on_direct_route_has_minimal_detour(self):
        # Driver: SF → Stanford (roughly south)
        # Rider origin: midpoint of that route
        mid_lat = (SF_LAT + STANFORD_LAT) / 2
        mid_lng = (SF_LNG + STANFORD_LNG) / 2
        detour = calculate_detour(
            (SF_LAT, SF_LNG),
            (STANFORD_LAT, STANFORD_LNG),
            (mid_lat, mid_lng),
        )
        # Detour should be very small (nearly on the route)
        assert detour < 5.0, f"Expected minimal detour, got {detour:.2f} miles"

    def test_rider_off_route_adds_positive_detour(self):
        # Driver goes SF → Stanford; rider is in San Jose (off to the east)
        detour = calculate_detour(
            (SF_LAT, SF_LNG),
            (STANFORD_LAT, STANFORD_LNG),
            (SAN_JOSE_LAT, SAN_JOSE_LNG),
        )
        assert detour > 0, "Off-route rider should add positive detour"

    def test_detour_never_negative(self):
        detour = calculate_detour(
            (0.0, 0.0), (10.0, 0.0), (5.0, 100.0)
        )
        assert detour >= 0


# ─────────────────────────────────────────────────────────────
# Unit tests – rank_trips
# ─────────────────────────────────────────────────────────────

class TestRankTrips:
    def test_empty_trips_returns_empty(self):
        result = rank_trips(SF_LAT, SF_LNG, [])
        assert result == []

    def test_single_trip_score_is_zero(self):
        trip = make_trip("t1", STANFORD_LAT, STANFORD_LNG, SAN_JOSE_LAT, SAN_JOSE_LNG)
        result = rank_trips(SF_LAT, SF_LNG, [trip])
        assert len(result) == 1
        assert result[0].score == 0.0

    def test_returns_all_trips(self):
        trips = [
            make_trip("t1", STANFORD_LAT, STANFORD_LNG, SAN_JOSE_LAT, SAN_JOSE_LNG),
            make_trip("t2", SF_LAT, SF_LNG, STANFORD_LAT, STANFORD_LNG),
            make_trip("t3", SAN_JOSE_LAT, SAN_JOSE_LNG, SF_LAT, SF_LNG),
        ]
        result = rank_trips(SF_LAT, SF_LNG, trips)
        assert len(result) == 3

    def test_closer_pickup_scores_better(self):
        # Trip A: driver origin is close to rider (SF)
        # Trip B: driver origin is far from rider (San Jose)
        rider_lat, rider_lng = SF_LAT, SF_LNG
        trip_close = make_trip("close", SF_LAT + 0.01, SF_LNG + 0.01, STANFORD_LAT, STANFORD_LNG)
        trip_far = make_trip("far", SAN_JOSE_LAT, SAN_JOSE_LNG, STANFORD_LAT, STANFORD_LNG)
        result = rank_trips(rider_lat, rider_lng, [trip_close, trip_far])
        ids = [r.id for r in result]
        assert ids[0] == "close", f"Closer pickup should rank first, got {ids}"

    def test_scores_sorted_ascending(self):
        trips = [
            make_trip("t1", SAN_JOSE_LAT, SAN_JOSE_LNG, STANFORD_LAT, STANFORD_LNG),
            make_trip("t2", SF_LAT, SF_LNG, STANFORD_LAT, STANFORD_LNG),
        ]
        result = rank_trips(SF_LAT, SF_LNG, trips)
        scores = [r.score for r in result]
        assert scores == sorted(scores), "Results must be sorted ascending by score"

    def test_scores_between_0_and_1(self):
        trips = [
            make_trip("t1", STANFORD_LAT, STANFORD_LNG, SAN_JOSE_LAT, SAN_JOSE_LNG),
            make_trip("t2", SF_LAT, SF_LNG, STANFORD_LAT, STANFORD_LNG),
            make_trip("t3", SAN_JOSE_LAT, SAN_JOSE_LNG, SF_LAT, SF_LNG),
        ]
        result = rank_trips(SF_LAT, SF_LNG, trips)
        for r in result:
            assert 0.0 <= r.score <= 1.0, f"Score {r.score} is out of [0,1] range"

    def test_eta_is_non_negative_integer(self):
        trip = make_trip("t1", STANFORD_LAT, STANFORD_LNG, SAN_JOSE_LAT, SAN_JOSE_LNG)
        result = rank_trips(SF_LAT, SF_LNG, [trip])
        assert result[0].eta_minutes >= 0
        assert isinstance(result[0].eta_minutes, int)

    def test_pickup_miles_matches_haversine(self):
        rider_lat, rider_lng = SF_LAT, SF_LNG
        trip = make_trip("t1", STANFORD_LAT, STANFORD_LNG, SAN_JOSE_LAT, SAN_JOSE_LNG)
        result = rank_trips(rider_lat, rider_lng, [trip])
        expected = haversine(rider_lat, rider_lng, STANFORD_LAT, STANFORD_LNG)
        assert abs(result[0].pickup_miles - expected) < 0.01


# ─────────────────────────────────────────────────────────────
# Endpoint tests
# ─────────────────────────────────────────────────────────────

class TestHealthEndpoint:
    def test_health_returns_200(self):
        res = client.get("/health")
        assert res.status_code == 200

    def test_health_returns_ok(self):
        res = client.get("/health")
        body = res.json()
        assert body["status"] == "ok"
        assert body["service"] == "cruze-matcher"


class TestRankEndpoint:
    def test_rank_empty_trips(self):
        res = client.post("/rank", json={"rider_lat": SF_LAT, "rider_lng": SF_LNG, "trips": []})
        assert res.status_code == 200
        assert res.json()["ranked_trips"] == []

    def test_rank_returns_200(self):
        payload = {
            "rider_lat": SF_LAT,
            "rider_lng": SF_LNG,
            "trips": [
                {
                    "id": "t1",
                    "from_lat": STANFORD_LAT,
                    "from_lng": STANFORD_LNG,
                    "to_lat": SAN_JOSE_LAT,
                    "to_lng": SAN_JOSE_LNG,
                    "depart_time": "2024-06-15T08:00:00Z",
                    "seats_available": 2,
                }
            ],
        }
        res = client.post("/rank", json=payload)
        assert res.status_code == 200
        body = res.json()
        assert "ranked_trips" in body
        assert len(body["ranked_trips"]) == 1

    def test_rank_result_fields(self):
        payload = {
            "rider_lat": SF_LAT,
            "rider_lng": SF_LNG,
            "trips": [
                {
                    "id": "t1",
                    "from_lat": STANFORD_LAT,
                    "from_lng": STANFORD_LNG,
                    "to_lat": SAN_JOSE_LAT,
                    "to_lng": SAN_JOSE_LNG,
                    "depart_time": "2024-06-15T08:00:00Z",
                    "seats_available": 2,
                }
            ],
        }
        res = client.post("/rank", json=payload)
        trip = res.json()["ranked_trips"][0]
        assert "id" in trip
        assert "pickup_miles" in trip
        assert "detour_miles" in trip
        assert "score" in trip
        assert "eta_minutes" in trip

    def test_rank_missing_rider_lat_returns_422(self):
        res = client.post("/rank", json={"rider_lng": SF_LNG, "trips": []})
        assert res.status_code == 422

    def test_rank_missing_trips_returns_422(self):
        res = client.post("/rank", json={"rider_lat": SF_LAT, "rider_lng": SF_LNG})
        assert res.status_code == 422

    def test_rank_multiple_trips_sorted(self):
        payload = {
            "rider_lat": SF_LAT,
            "rider_lng": SF_LNG,
            "trips": [
                {
                    "id": "far",
                    "from_lat": SAN_JOSE_LAT,
                    "from_lng": SAN_JOSE_LNG,
                    "to_lat": STANFORD_LAT,
                    "to_lng": STANFORD_LNG,
                    "depart_time": "2024-06-15T08:00:00Z",
                    "seats_available": 1,
                },
                {
                    "id": "close",
                    "from_lat": SF_LAT + 0.01,
                    "from_lng": SF_LNG + 0.01,
                    "to_lat": STANFORD_LAT,
                    "to_lng": STANFORD_LNG,
                    "depart_time": "2024-06-15T08:00:00Z",
                    "seats_available": 1,
                },
            ],
        }
        res = client.post("/rank", json=payload)
        ranked = res.json()["ranked_trips"]
        assert ranked[0]["id"] == "close", "Closer trip should rank first"
        scores = [r["score"] for r in ranked]
        assert scores == sorted(scores)
