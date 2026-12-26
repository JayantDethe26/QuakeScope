# 🌍 QuakeScope: Global Seismicity Outlook 2027

**A machine-learning ranking of where magnitude 5.5+ earthquakes are most likely in 2027, shown on an interactive 3D globe.**

![React](https://img.shields.io/badge/React-20232A?logo=react)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs)
![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)

> ⚠️ **This is a research project, not an earthquake prediction or warning system.** It cannot tell when, where exactly, or how strong an earthquake will be.

<!-- Add a screenshot at docs/screenshot.png, then uncomment the line below. -->
<!-- ![QuakeScope globe](docs/screenshot.png) -->

## ✨ Features

- 🌐 Rotating 3D Earth with a spike for each ranked grid cell
- 🔴 Taller, warmer spikes for higher-ranked cells
- 🎚️ Top 100, 300, 1000 and 5000 views
- 📍 Click a spike to see its rank, baseline rank, model score, coordinates and nearby place
- 🔄 Reset view to zoom out and resume rotation
- 📱 Responsive layout for desktop and mobile

## 🧠 How it works

```
USGS catalogue → Feature engineering → HistGradientBoosting → GeoJSON → React + Globe.gl
```

| Item | Detail |
|---|---|
| Data | USGS earthquake catalogue, 1990 to 21 December 2026 |
| Grid | 16,200 cells of 2° × 2° |
| Target | At least one M5.5+ earthquake in a cell during the year |
| Features | Historical seismicity of each cell and its spatial neighbours |
| Model | `HistGradientBoostingClassifier` |

Predictions are computed in Google Colab and exported as GeoJSON. The website does not run the model.

## 📊 Model performance

| Metric | Model | Historical baseline |
|---|---|---|
| ROC-AUC | _TBD_ | _TBD_ |
| PR-AUC | _TBD_ | _TBD_ |
| Top-5% capture | _TBD_ | _TBD_ |

Test period: _TBD_

## 🚀 Getting started

**Requirements:** Node.js and npm.

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
npm run dev
```

Place the exported predictions at `public/data/earthquake_risk_2027.geojson`.

### Place names (optional)

Place names come from a reverse-geocoding API, which must be running separately:

```
GET /api/v1/locations/reverse?lat=23&lon=93
→ { "country": "...", "state": "...", "city": "...", "locality": "..." }
```

For local development, proxy it in `vite.config.js`:

```js
server: {
  proxy: { "/api": "http://127.0.0.1:8000" },
},
```

In production, your host must forward `/api` to the backend, or set `VITE_API_URL` to the full endpoint URL before building. Without the API, the globe and rankings still work.

## 📁 Key files

```
public/data/earthquake_risk_2027.geojson   # Model predictions
src/components/EarthGlobe.jsx              # Globe and details panel
vite.config.js                             # Vite settings and API proxy
```

## 🔍 Limitations

- Ranks are **relative**. Model scores are not calibrated probabilities.
- A low rank does **not** mean an area is safe.
- The 2026 catalogue is incomplete.
- Damage, population exposure and building vulnerability are not modelled.
- Cells cover less area towards the poles.
- Place names refer to the area near a cell's centre, not the whole cell.

For official earthquake information, consult your national seismological agency.

## 🙏 Acknowledgements

- Earthquake data: [USGS Earthquake Catalog](https://earthquake.usgs.gov/earthquakes/search/)
- Visualisation: [Globe.gl](https://github.com/vasturiano/globe.gl) and [Three.js](https://threejs.org/)