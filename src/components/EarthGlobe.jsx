import { useEffect, useRef, useState } from "react";
import Globe from "globe.gl";
import * as THREE from "three";

const API_URL =
    import.meta.env.VITE_API_URL ||
    "/api/v1/locations/reverse";

// Inline styles cannot use media queries, so the layout lives here.
const LAYOUT = `
.eg { display: grid; grid-template-columns: minmax(0, 1fr) 340px; height: 750px; }
.eg-stage { position: relative; min-width: 0; height: 750px; }
.eg-panel { border-left: 1px solid rgba(100,160,220,0.2); overflow-y: auto; }
.eg button { font: inherit; font-size: 13px; white-space: nowrap; }
.eg-hint { position: absolute; bottom: 20px; left: 0; right: 0; display: flex; justify-content: center; pointer-events: none; }
.eg-hint span { display: flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: 999px; background: rgba(7,17,31,0.85); border: 1px solid rgba(105,200,255,0.3); color: #dcecff; font-size: 13px; letter-spacing: 0.4px; white-space: nowrap; }
.eg-hint i { width: 8px; height: 8px; border-radius: 50%; background: #f3722c; box-shadow: 0 0 10px #f3722c; }
@media (max-width: 800px) {
    .eg { grid-template-columns: minmax(0, 1fr); height: auto; }
    .eg-stage { height: 520px; }
    .eg-status { display: none; }
    .eg button { padding: 7px 9px !important; }
    .eg-panel { border-left: 0; border-top: 1px solid rgba(100,160,220,0.2); }
}
`;

const LOWER_COLOR = "#8d6e4f";

const EarthGlobe = () => {
    const globeContainerRef = useRef(null);
    const locationCacheRef = useRef(new Map());
    const activeHexRef = useRef(null);

    const [status, setStatus] = useState("Loading risk forecast...");
    const [hoverInfo, setHoverInfo] = useState(null);
    const [locationLoading, setLocationLoading] = useState(false);
    const [cells, setCells] = useState([]);
    const [limit, setLimit] = useState(300);
    const globeRef = useRef(null);
    const resetRef = useRef(null);

    // Convert the spatial rank into a normalized intensity value.
    const getIntensity = (rank) =>
        Math.max(0, Math.min(1, 1 - (rank - 1) / 999));

    // One warm scale: the redder and taller the spike, the higher the rank.
    const getRiskColor = (intensity) => {
        if (intensity >= 0.8) return "#e5383b";
        if (intensity >= 0.5) return "#f3722c";
        if (intensity >= 0.25) return "#f8961e";
        return "#f9c74f";
    };

    useEffect(() => {
        const container = globeContainerRef.current;
        if (!container) return;

        let cancelled = false;
        let animationFrameId;
        let globe = null;
        let resizeObserver = null;

        // Initialize the globe only after its container has valid dimensions.
        const initializeGlobe = () => {
            if (cancelled) return;

            const width = container.clientWidth;
            const height = container.clientHeight;

            if (width <= 0 || height <= 0) {
                animationFrameId = requestAnimationFrame(initializeGlobe);
                return;
            }

            // A solid cone, one unit tall, standing on the surface.
            const spikeGeometry = new THREE.ConeGeometry(0.6, 1, 8);
            spikeGeometry.translate(0, 0.5, 0);
            spikeGeometry.rotateX(Math.PI / 2);

            const materials = new Map();
            const materialFor = (color) => {
                if (!materials.has(color)) {
                    materials.set(
                        color,
                        new THREE.MeshBasicMaterial({ color })
                    );
                }
                return materials.get(color);
            };
            const selectedMaterial = materialFor("#ffffff");
            let selected = null;

            // Create the Earth visualization.
            globe = Globe()(container)
                .width(width)
                .height(height)
                .backgroundColor("#02040b")
                .globeImageUrl(
                    "https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-night.jpg"
                )
                .showAtmosphere(true)
                .atmosphereColor("#3186c8")
                .atmosphereAltitude(0.13)
                // One short spike per cell.
                .customThreeObject((d) => {
                    const intensity = d.properties.risk_intensity;
                    const spike = new THREE.Mesh(
                        spikeGeometry,
                        materialFor(
                            d.properties.spatial_rank > 1000
                                ? LOWER_COLOR
                                : getRiskColor(intensity)
                        )
                    );
                    spike.scale.z =
                        d.properties.spatial_rank > 1000
                            ? 0.8
                            : 1.5 + 6 * intensity ** 2;
                    d.spike = spike;
                    return spike;
                })
                .customThreeObjectUpdate((object, d) => {
                    const [lng, lat] = d.centre;
                    Object.assign(object.position, globe.getCoords(lat, lng, 0));
                    object.lookAt(object.position.clone().multiplyScalar(2));
                })
                .customLayerLabel(
                    (d) => `Spatial rank #${d.properties.spatial_rank}`
                );

            globeRef.current = globe;

            // Set the initial camera position and rotation.
            globe.pointOfView(
                { lat: -15, lng: 150, altitude: 2.5 },
                1000
            );

            globe.controls().autoRotate = true;
            globe.controls().autoRotateSpeed = 0.15;

            // Keep the globe responsive when its container changes size.
            resizeObserver = new ResizeObserver(() => {
                if (!globe || cancelled) return;

                const newWidth = container.clientWidth;
                const newHeight = container.clientHeight;

                if (newWidth > 0 && newHeight > 0) {
                    globe.width(newWidth);
                    globe.height(newHeight);
                }
            });

            resizeObserver.observe(container);

            // Load and prepare the high-risk geographical cells.
            fetch("/data/earthquake_risk_2027.geojson")
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(
                            `GeoJSON error: ${response.status}`
                        );
                    }

                    return response.json();
                })
                .then((geojson) => {
                    if (cancelled) return;

                    if (!Array.isArray(geojson.features)) {
                        throw new Error("Invalid GeoJSON data");
                    }

                    const riskPoints = geojson.features
                        .filter(
                            (feature) =>
                                Number(feature.properties.spatial_rank) <= 5000
                        )
                        .map((feature) => {
                            const properties = feature.properties;
                            // The last point repeats the first, so leave it out.
                            const ring =
                                feature.geometry.coordinates[0].slice(0, -1);

                            // Calculate the approximate centre of each grid cell.
                            const longitude =
                                ring.reduce(
                                    (sum, point) => sum + point[0],
                                    0
                                ) / ring.length;

                            const latitude =
                                ring.reduce(
                                    (sum, point) => sum + point[1],
                                    0
                                ) / ring.length;

                            const rank = Number(properties.spatial_rank);

                            const west = longitude - 1;
                            const east = longitude + 1;
                            const south = latitude - 1;
                            const north = latitude + 1;

                            return {
                                type: "Feature",
                                centre: [longitude, latitude],
                                geometry: {
                                    type: "Polygon",
                                    // Clockwise order, as globe.gl expects
                                    coordinates: [[
                                        [west, south],
                                        [west, north],
                                        [east, north],
                                        [east, south],
                                        [west, south],
                                    ]],
                                },
                                properties: {
                                    cell_id: properties.cell_id,
                                    spatial_rank: rank,
                                    baseline_rank: properties.baseline_rank,
                                    risk_score: Number(
                                        properties.spatial_risk_score ?? 0
                                    ),
                                    risk_intensity: getIntensity(rank),
                                    // 16,200 cells, so 162 cells are 1%
                                    risk_category: `Top ${Math.max(
                                        5,
                                        Math.ceil(rank / 162)
                                    )}%`,
                                },
                            };
                        });

                    if (cancelled) return;

                    setCells(riskPoints);

                })
                .catch((error) => {
                    if (!cancelled) {
                        console.error("Risk loading error:", error);
                        setStatus(`Error: ${error.message}`);
                    }
                });

            // Fetch location information only when a user clicks a hexagon.
            const selectCell = async (cell) => {
                const properties = cell.properties;
                const [longitude, latitude] = cell.centre;
                globe.controls().autoRotate = false;
                // Turn the chosen spike white.
                if (selected) {
                    selected.spike.material = materialFor(
                        selected.properties.spatial_rank > 1000
                            ? LOWER_COLOR
                            : getRiskColor(selected.properties.risk_intensity)
                    );
                }
                cell.spike.material = selectedMaterial;
                selected = cell;
                globe.pointOfView(
                    { lat: latitude, lng: longitude, altitude: 1.8 },
                    900
                );

                const hexKey = `${properties.cell_id}-${latitude.toFixed(
                    3
                )}-${longitude.toFixed(3)}`;

                activeHexRef.current = hexKey;

                // Display risk information immediately while location loads.
                setHoverInfo({
                    cellId: properties.cell_id,
                    spatialRank: properties.spatial_rank,
                    baselineRank: properties.baseline_rank,
                    riskScore: properties.risk_score,
                    riskCategory: properties.risk_category,
                    latitude,
                    longitude,
                    country: null,
                    state: null,
                    city: null,
                });

                const cached = locationCacheRef.current.get(hexKey);

                if (cached) {
                    setHoverInfo((current) =>
                        activeHexRef.current === hexKey
                            ? { ...current, ...cached }
                            : current
                    );

                    setLocationLoading(false);
                    return;
                }

                setLocationLoading(true);

                try {
                    const params = new URLSearchParams({
                        lat: latitude.toString(),
                        lon: longitude.toString(),
                    });

                    const response = await fetch(
                        `${API_URL}?${params}`
                    );

                    if (!response.ok) {
                        throw new Error(
                            `Location API error: ${response.status}`
                        );
                    }

                    const location = await response.json();

                    const locationData = {
                        country: location.country || "Unknown",
                        state: location.state || null,
                        city: location.city || location.locality || null,
                        locality: location.locality || null,
                    };

                    locationCacheRef.current.set(
                        hexKey,
                        locationData
                    );

                    // Update the panel only if this is still the selected hexagon.
                    if (activeHexRef.current === hexKey) {
                        setHoverInfo((current) =>
                            current &&
                            activeHexRef.current === hexKey
                                ? { ...current, ...locationData }
                                : current
                        );

                        setLocationLoading(false);
                    }
                } catch (error) {
                    console.error(
                        "Reverse geocoding error:",
                        error
                    );

                    if (activeHexRef.current === hexKey) {
                        setHoverInfo((current) =>
                            current &&
                            activeHexRef.current === hexKey
                                ? {
                                      ...current,
                                      country: "Location unavailable",
                                  }
                                : current
                        );

                        setLocationLoading(false);
                    }
                }
            };

            // Zoom back out, clear the selection and start rotating again.
            resetRef.current = () => {
                if (selected) {
                    selected.spike.material = materialFor(
                        selected.properties.spatial_rank > 1000
                            ? LOWER_COLOR
                            : getRiskColor(selected.properties.risk_intensity)
                    );
                    selected = null;
                }
                activeHexRef.current = null;
                setHoverInfo(null);
                setLocationLoading(false);
                globe.pointOfView({ altitude: 2.5 }, 900);
                globe.controls().autoRotate = true;
            };

            // Spikes are thin, so also accept clicks on the ground nearby.
            globe.onCustomLayerClick(selectCell);
            globe.onGlobeClick(({ lat, lng }) => {
                const hit = globe.customLayerData().find(
                    ({ centre }) =>
                        Math.abs(centre[1] - lat) <= 1 &&
                        Math.abs(centre[0] - lng) <= 1
                );
                if (hit) selectCell(hit);
                else resetRef.current();
            });
        };

        animationFrameId = requestAnimationFrame(initializeGlobe);

        // Clean up the globe and observer when the component unmounts.
        return () => {
            cancelled = true;
            activeHexRef.current = null;

            cancelAnimationFrame(animationFrameId);

            if (resizeObserver) {
                resizeObserver.disconnect();
            }

            if (globe) {
                globe._destructor?.();
            }

            container.innerHTML = "";
        };
    }, []);

    // Worked out during render, so no state update is needed in an effect.
    const shownCount = cells.filter(
        (cell) => cell.properties.spatial_rank <= limit
    ).length;
    const statusText = cells.length
        ? `Displaying the top ${shownCount} cells`
        : status;

    // Show only the chosen number of top-ranked cells.
    useEffect(() => {
        if (!cells.length) return;
        const shown = cells.filter(
            (cell) => cell.properties.spatial_rank <= limit
        );
        globeRef.current.customLayerData(shown);
    }, [cells, limit]);

    // Render the globe beside the persistent location details panel.
    return (
        <div
            className="eg"
            style={{
                width: "100%",
                background: "#02040b",
                color: "#e6f1ff",
                borderRadius: "12px",
                overflow: "hidden",
                fontFamily: "Arial, sans-serif",
            }}
        >
            <style>{LAYOUT}</style>

            {/* Globe visualization */}
            <div className="eg-stage">
                <div
                    ref={globeContainerRef}
                    style={{ width: "100%", height: "100%" }}
                />

                <div
                    style={{
                        position: "absolute",
                        top: "18px",
                        right: "18px",
                        maxWidth: "calc(100% - 36px)",
                        justifyContent: "flex-end",
                        flexWrap: "wrap",
                        display: "flex",
                        gap: "8px",
                    }}
                >
                    {hoverInfo && (
                        <button
                            onClick={() => resetRef.current()}
                            style={{
                                padding: "8px 14px",
                                borderRadius: "8px",
                                border: "1px solid #69c8ff",
                                background: "#07111f",
                                color: "#69c8ff",
                                cursor: "pointer",
                            }}
                        >
                            ✕ Reset view
                        </button>
                    )}
                    {[100, 300, 1000, 5000].map((n) => (
                        <button
                            key={n}
                            onClick={() => setLimit(n)}
                            aria-pressed={limit === n}
                            style={{
                                padding: "8px 14px",
                                borderRadius: "8px",
                                border: "1px solid rgba(100,160,220,0.3)",
                                background: limit === n ? "#e6f1ff" : "#07111f",
                                color: limit === n ? "#07111f" : "#dcecff",
                                cursor: "pointer",
                            }}
                        >
                            Top {n}
                        </button>
                    ))}
                </div>

                <div
                    className="eg-status"
                    style={{
                        position: "absolute",
                        top: "18px",
                        left: "18px",
                        padding: "9px 13px",
                        background: "rgba(5,12,25,0.88)",
                        border: "1px solid rgba(100,160,220,0.2)",
                        borderRadius: "8px",
                        color: "#dcecff",
                        fontSize: "12px",
                        pointerEvents: "none",
                    }}
                >
                    {statusText}
                </div>

                <div className="eg-hint">
                    <span>
                        <i />
                        Click a spike to see the details
                    </span>
                </div>
            </div>

            {/* Persistent location information panel */}
            <aside
                className="eg-panel"
                style={{
                    padding: "24px 20px",
                    background: "#07111f",
                    minWidth: 0,
                    boxSizing: "border-box",
                }}
            >
                <div
                    style={{
                        color: "#69c8ff",
                        fontSize: "11px",
                        fontWeight: "bold",
                        letterSpacing: "1.5px",
                    }}
                >
                    SEISMIC RISK INTELLIGENCE
                </div>

                <h2
                    style={{
                        fontSize: "20px",
                        margin: "12px 0 5px",
                    }}
                >
                    Location Details
                </h2>

                {!hoverInfo ? (
                    <div
                        style={{
                            marginTop: "30px",
                            color: "#8498ae",
                            lineHeight: 1.7,
                            fontSize: "13px",
                        }}
                    >
                        Click a spike on the globe to
                        explore its geographical location and 2027
                        relative earthquake risk.
                    </div>
                ) : (
                    <>
                        <div
                            style={{
                                marginTop: "25px",
                                padding: "16px",
                                borderRadius: "10px",
                                background: "rgba(30,65,100,0.2)",
                                border: "1px solid rgba(100,160,220,0.2)",
                            }}
                        >
                            <div
                                style={{
                                    fontSize: "21px",
                                    fontWeight: "bold",
                                }}
                            >
                                {hoverInfo.city
                                    ? `Near ${hoverInfo.city}`
                                    :
                                    (locationLoading
                                        ? "Finding location..."
                                        : "Unknown location")}
                            </div>

                            <div
                                style={{
                                    color: "#91abc5",
                                    fontSize: "13px",
                                    marginTop: "5px",
                                }}
                            >
                                {[hoverInfo.state, hoverInfo.country]
                                    .filter(Boolean)
                                    .join(", ")}
                            </div>
                        </div>

                        <h3
                            style={{
                                fontSize: "13px",
                                marginTop: "26px",
                            }}
                        >
                            RISK INFORMATION
                        </h3>

                        {[
                            ["Cell ID", hoverInfo.cellId],
                            ["Spatial rank", `#${hoverInfo.spatialRank}`],
                            [
                                "Baseline rank",
                                hoverInfo.baselineRank == null
                                    ? "N/A"
                                    : `#${hoverInfo.baselineRank}`,
                            ],
                            [
                                "Model score",
                                Number(hoverInfo.riskScore).toFixed(5),
                            ],
                            ["Category", hoverInfo.riskCategory],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "12px",
                                    padding: "12px 0",
                                    borderBottom:
                                        "1px solid rgba(120,150,180,0.13)",
                                    fontSize: "13px",
                                }}
                            >
                                <span style={{ color: "#91abc5" }}>
                                    {label}
                                </span>

                                <strong style={{ textAlign: "right" }}>
                                    {value}
                                </strong>
                            </div>
                        ))}

                        <h3
                            style={{
                                fontSize: "13px",
                                marginTop: "25px",
                            }}
                        >
                            COORDINATES
                        </h3>

                        <div
                            style={{
                                color: "#b5c8dc",
                                fontSize: "13px",
                                lineHeight: 2,
                            }}
                        >
                            Latitude: {hoverInfo.latitude.toFixed(4)}°
                            <br />
                            Longitude: {hoverInfo.longitude.toFixed(4)}°
                        </div>
                    </>
                )}

                {/* Risk intensity legend */}
                <div
                    style={{
                        marginTop: "30px",
                        paddingTop: "20px",
                        borderTop: "1px solid rgba(100,160,220,0.2)",
                    }}
                >
                    <div
                        style={{
                            fontSize: "12px",
                            fontWeight: "bold",
                        }}
                    >
                        RISK INTENSITY
                    </div>

                    {[
                        ["#e5383b", "Rank 1–200"],
                        ["#f3722c", "Rank 201–500"],
                        ["#f8961e", "Rank 501–750"],
                        ["#f9c74f", "Rank 751–1000"],
                        [LOWER_COLOR, "Rank 1001–5000"],
                    ].map(([color, label]) => (
                        <div
                            key={label}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                marginTop: "12px",
                                fontSize: "12px",
                                color: "#b5c8dc",
                            }}
                        >
                            <div
                                style={{
                                    width: "20px",
                                    height: "7px",
                                    borderRadius: "3px",
                                    background: color,
                                }}
                            />

                            {label}
                        </div>
                    ))}
                </div>

                <p style={{ marginTop: "24px", color: "#8498ae", fontSize: "12px", lineHeight: 1.6 }}>
                    Research project, not an earthquake warning system.
                </p>
            </aside>
        </div>
    );
};

export default EarthGlobe;