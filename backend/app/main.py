
## FastAPI reverse-geocoding endpoint with BigDataCloud and in-memory caching.

import os
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

app = FastAPI(title="Earthquake Risk API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BIGDATACLOUD_API_KEY = os.getenv("BIGDATACLOUD_API_KEY")

GEOCODING_URL = "https://api-bdc.net/data/reverse-geocode"

location_cache = {}
CACHE_TTL = 60 * 60 * 24 * 30
MAX_CACHE_SIZE = 5000


@app.get("/")
async def root():
    return {"message": "Earthquake Risk API is running"}


@app.get("/api/v1/locations/reverse")
async def reverse_geocode(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    if not BIGDATACLOUD_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="BigDataCloud API key is not configured",
        )

    cache_key = (round(lat, 3), round(lon, 3))
    now = time.monotonic()

    cached = location_cache.get(cache_key)

    if cached and cached["expires_at"] > now:
        return {**cached["data"], "cached": True}

    params = {
        "latitude": lat,
        "longitude": lon,
        "localityLanguage": "en",
    }

    headers = {
        "x-bdc-key": BIGDATACLOUD_API_KEY,
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                GEOCODING_URL,
                params=params,
                headers=headers,
            )

            response.raise_for_status()
            result = response.json()

    except httpx.HTTPStatusError as error:
        print("BigDataCloud API error:", error.response.text)

        raise HTTPException(
            status_code=502,
            detail="Reverse geocoding provider returned an error",
        )

    except httpx.RequestError as error:
        print("BigDataCloud connection error:", str(error))

        raise HTTPException(
            status_code=503,
            detail="Could not connect to reverse geocoding provider",
        )

    location = {
        "latitude": lat,
        "longitude": lon,
        "country": result.get("countryName"),
        "country_code": result.get("countryCode"),
        "state": result.get("principalSubdivision"),
        "city": result.get("city") or result.get("locality"),
        "locality": result.get("locality"),
    }

    if len(location_cache) >= MAX_CACHE_SIZE:
        location_cache.clear()

    location_cache[cache_key] = {
        "data": location,
        "expires_at": now + CACHE_TTL,
    }

    return {**location, "cached": False}
