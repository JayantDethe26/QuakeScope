 <div align="center">

# 🌍 QuakeScope
### Global Seismicity Outlook 2027

<img
  src="docs/banner.png"
  alt="QuakeScope — Global Seismicity Outlook 2027"
  width="100%"
/>

**Where are M5.5+ earthquakes more likely to occur in 2027?**

A machine-learning-based relative risk ranking of 16,200 geographical grid cells, visualized through an interactive 3D globe.

[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)

[Features](#-features) • [Architecture](#-system-architecture) • [Machine Learning](#-machine-learning-approach) • [Performance](#-model-performance) • [Installation](#-getting-started) • [Limitations](#-limitations--scientific-caveats)

</div>

> [!WARNING]
> **Research project, not an earthquake prediction or early-warning system.**
>
> QuakeScope estimates relative geographical risk rankings based on historical seismicity. It cannot predict the exact time, location, magnitude or occurrence of an individual earthquake. Its scores are not calibrated probabilities and must not be used for emergency decisions.

---

## 🌐 Overview

Earthquakes are complex geophysical events influenced by multiple geological and tectonic processes. Although their exact occurrence cannot currently be predicted reliably, historical seismicity can help identify geographical areas with comparatively higher earthquake activity.

**QuakeScope** explores this idea through a machine learning pipeline that evaluates historical earthquake activity across a global geographical grid.

The project divides the Earth into **16,200 cells of 2° × 2°** and estimates the relative likelihood of observing at least one earthquake of magnitude 5.5 or greater in each cell during 2027.

The resulting rankings are visualized through an interactive 3D Earth, allowing users to explore higher-ranked geographical regions, inspect individual cells and compare model rankings with a historical baseline.

### Project highlights

- Global earthquake catalogue containing 18,176 M5.5+ events.
- 16,200 geographical grid cells.
- Spatial and temporal feature engineering.
- HistGradientBoostingClassifier-based classification model.
- Historical baseline comparison.
- Interactive 3D globe with individually selectable risk markers.
- Reverse geocoding for geographical context.
- Precomputed 2027 forecast served through GeoJSON.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🌍 Interactive 3D globe | Explore the Earth using a rotating 3D visualization. |
| 📍 Individual risk markers | Each marker represents a geographical grid cell. |
| 🔥 Relative risk visualization | Taller and warmer-coloured markers represent higher-ranked cells. |
| 🎚️ Dynamic filters | Display the Top 100, 300 or 1,000 ranked cells. |
| 🧭 Camera navigation | Selecting a marker zooms into its geographical location. |
| 📊 Cell-level information | View spatial rank, baseline rank, model score and coordinates. |
| 🌐 Reverse geocoding | Retrieve nearby country, state and city information. |
| 🔄 Reset view | Clear the selected cell, zoom out and resume globe rotation. |
| 📱 Responsive interface | Explore the visualization across supported screen sizes. |

### Risk visualization

The current visualization uses a warm colour scale based on spatial ranking.

| Colour | Spatial rank | Relative ranking |
|---|---:|---|
| 🔴 Red | 1–200 | Highest |
| 🟠 Orange | 201–500 | High |
| 🟡 Amber | 501–1,000 | Lower within displayed selection |

*The ranking is relative to the 16,200 evaluated cells. A lower numerical rank indicates a higher model ranking.*

---

## 🧠 System Architecture

QuakeScope separates model development and forecasting from the interactive visualization.

### End-to-end pipeline

```mermaid
flowchart TD
    A["USGS Earthquake Catalogue"] --> B["Data Cleaning and Filtering"]
    B --> C["Global 2° × 2° Grid"]
    C --> D["Spatial and Temporal Feature Engineering"]
    D --> E["HistGradientBoostingClassifier"]
    E --> F["Historical Evaluation"]
    F --> G["2027 Relative Risk Scores"]
    G --> H["GeoJSON Export"]
    H --> I["React + Globe.gl"]
    I --> J["Interactive 3D Visualization"]
```

### Application architecture

```mermaid
flowchart TD
    A["User"] --> B["React + Vite Frontend"]
    B --> C["Globe.gl + Three.js"]
    B --> D["GeoJSON Forecast"]
    B --> E["FastAPI Backend"]
    E --> F["BigDataCloud Reverse Geocoding API"]
    C --> G["Interactive Risk Visualization"]
    D --> G
    F --> H["Country / State / City Information"]
    H --> G
```

### Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite |
| 3D visualization | Globe.gl, Three.js |
| Geographical data | GeoJSON |
| Machine learning | Python, scikit-learn |
| Model | HistGradientBoostingClassifier |
| Backend | FastAPI |
| HTTP client | HTTPX |
| Reverse geocoding | BigDataCloud API |
| Data processing | Pandas, NumPy |
| Development environment | Google Colab, VS Code |
| Deployment | Vercel |

---

## 🧪 Machine Learning Approach

### 1. Dataset

The project uses earthquake records from the [USGS Earthquake Catalog](https://earthquake.usgs.gov/earthquakes/search/).

| Parameter | Description |
|---|---|
| Data source | USGS Earthquake Catalog |
| Historical period | 1990 – 21 December 2026 |
| Magnitude threshold | M5.5 and above |
| Number of earthquake records | 18,176 |
| Geographical coverage | Global |
| Grid resolution | 2° × 2° |
| Total geographical cells | 16,200 |

### 2. Geographical grid generation

The Earth's surface is divided into a regular grid of 2° latitude and 2° longitude intervals.

Each earthquake is assigned to its corresponding geographical cell using its latitude and longitude.

This allows historical earthquake activity to be aggregated and analysed spatially.

The resulting dataset contains:

- 16,200 geographical cells.
- Annual earthquake activity for each cell.
- 599,400 cell-year observations.
- 9,945 positive cell-year observations.

### 3. Target variable

The problem is formulated as a binary classification task.

For each geographical cell and year:

- `1`: At least one M5.5+ earthquake occurred in the cell during that year.
- `0`: No M5.5+ earthquake occurred in the cell during that year.

The objective is to estimate the relative likelihood of a positive outcome for 2027.

### 4. Feature engineering

The model uses nine spatial and temporal features derived from historical earthquake activity.

The feature engineering process considers:

- Historical earthquake counts within individual geographical cells.
- Temporal seismicity patterns.
- Nearby earthquake activity.
- Neighbourhood-level seismicity summaries.
- Spatial relationships across surrounding geographical regions.

Neighbourhood activity is aggregated using two distance scales:

- 250 km neighbourhood.
- 700 km neighbourhood.

These features help the model account for the fact that earthquake activity is spatially distributed rather than independent across geographical boundaries.

### 5. Model selection

The selected model is:

**HistGradientBoostingClassifier**

It is a gradient-boosted decision tree classification algorithm available in scikit-learn.

It was selected to model potentially nonlinear relationships between historical seismicity, temporal activity and surrounding geographical features.

The model produces a classification score used to rank geographical cells.

### 6. Historical baseline

To understand whether machine learning provides an improvement over a simpler approach, the project also evaluates a historical baseline.

The baseline uses the historical average earthquake count as its ranking signal.

This comparison helps determine whether the spatial and temporal model adds useful ranking information beyond historical seismicity alone.

### 7. Forecast generation

After training and evaluation, the model generates relative risk scores for the 16,200 geographical cells.

The scores are ranked, and the geographical boundaries and associated model outputs are exported into GeoJSON.

The frontend consumes this precomputed output rather than executing the machine learning model inside the browser.

---

## 📊 Model Performance

The model was evaluated using a chronological train-test split to assess performance on later years.

| Dataset | Period |
|---|---|
| Training | 2000–2017 |
| Testing | 2018–2025 |
| Forecast target | 2027 |

### Model vs. historical baseline

| Evaluation metric | Spatial ML model | Historical baseline |
|---|---:|---:|
| ROC-AUC | **0.9714** | 0.9461 |
| Top-5% capture | 79.68% | **80.08%** |
| Top-5% precision | 25.97% | **26.11%** |
| PR-AUC | Not reported | Not reported |

### Understanding the metrics

**ROC-AUC**

Measures how well the model distinguishes positive cell-year observations from negative observations across different classification thresholds.

The spatial model achieved 0.9714, compared with 0.9461 for the historical baseline.

**Top-5% capture**

Measures the proportion of all positive observations captured within the highest-ranked 5% of geographical cells.

The spatial model captured 79.68%, while the baseline captured 80.08%.

**Top-5% precision**

Measures the proportion of positive observations among the selected highest-ranked 5% of cells.

The spatial model achieved 25.97%, compared with 26.11% for the baseline.

### Interpretation

The spatial machine learning model achieved a higher ROC-AUC than the historical baseline.

However, the historical baseline performed slightly better on Top-5% capture and precision.

This indicates that the machine learning model improves overall discrimination but does not outperform the baseline on every ranking metric.

These results should be interpreted together rather than using ROC-AUC alone to claim model superiority.

---

## 🗺️ GeoJSON and Visualization

The model-generated forecast is exported into:

`public/data/earthquake_risk_2027.geojson`

Each geographical feature contains its polygon boundaries and associated prediction metadata.

Important properties include:

| Property | Description |
|---|---|
| `cell_id` | Unique geographical cell identifier |
| `spatial_risk_score` | Model-generated relative score |
| `baseline_risk_score` | Historical baseline score |
| `spatial_rank` | Rank assigned by the spatial model |
| `baseline_rank` | Rank assigned by the baseline |
| `spatial_top5` | Indicates membership in the spatial model's top 5% |
| `baseline_top5` | Indicates membership in the baseline's top 5% |

The frontend converts geographical cell boundaries into representative locations for rendering the individual 3D markers.

Selecting a marker reveals its ranking information and retrieves nearby geographical context through the reverse-geocoding service.

**Why GeoJSON?**

GeoJSON provides a standardized way to represent geographical features and their associated properties.

It allows the frontend to visualize the output of the machine learning pipeline without loading or executing the Python model in the browser.

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- Python 3.10+
- Git

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd seismic-risk-forecast
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd backend
pip install fastapi uvicorn httpx python-dotenv
cd ..
```

### 4. Configure the backend

Create `backend/.env`:

```env
BIGDATACLOUD_API_KEY=your_bigdatacloud_api_key
```

Never commit this file or expose your API key in frontend code.

### 5. Start the FastAPI backend

From the project root:

```bash
uvicorn app.main:app --reload --app-dir backend
```

The backend will run at:

`http://127.0.0.1:8000`

API endpoint:

```text
GET /api/v1/locations/reverse?lat=23&lon=93
```

Example response:

```json
{
  "latitude": 23,
  "longitude": 93,
  "country": "Example Country",
  "country_code": "XX",
  "state": "Example State",
  "city": "Example City",
  "locality": "Example Locality",
  "cached": false
}
```

*The response values above are illustrative.*

### 6. Start the React frontend

Open another terminal at the project root:

```bash
npm run dev
```

The Vite development server will typically run at:

`http://localhost:5173`

### 7. Build for production

```bash
npm run build
```

The generated frontend files will be available in `dist/`.

---

## ☁️ Deployment

The application is designed to support deployment through Vercel.

The frontend and Python API can be configured as services within a single deployment, subject to Vercel's supported project configuration and runtime limits.

### Production environment variables

| Variable | Purpose |
|---|---|
| `BIGDATACLOUD_API_KEY` | Backend reverse-geocoding authentication |
| `VITE_API_URL` | Frontend API endpoint |

For a same-origin deployment, the frontend API endpoint can be:

```env
VITE_API_URL=/api/v1/locations/reverse
```

### Production considerations

- Keep API credentials in server-side environment variables.
- Never expose private API keys through Vite environment variables.
- Configure API routing and production environment variables.
- Ensure the GeoJSON file is included in the frontend deployment.
- Test globe rendering, API responses and reverse geocoding after deployment.
- Account for serverless execution limits and temporary in-memory caching.

---

## 📁 Project Structure

```text
seismic-risk-forecast/
│
├── backend/
│   ├── app/
│   │   └── main.py
│   ├── requirements.txt
│   └── .env
│
├── public/
│   └── data/
│       ├── earthquake_risk_2027.geojson
│       └── metrics.json
│
├── src/
│   ├── components/
│   │   └── EarthGlobe.jsx
│   ├── App.jsx
│   ├── main.jsx
│   ├── index.css
│   └── data.js
│
├── docs/
│   └── banner.png
│
├── package.json
├── package-lock.json
├── vite.config.js
├── vercel.json
├── .gitignore
└── README.md
```

---

## 🔍 Limitations & Scientific Caveats

QuakeScope is an experimental research project. Its results should be interpreted with care.

### 1. Relative scores, not probabilities

The model's output is used for ranking geographical cells.

A score of 0.8 does not mean an 80% probability of an earthquake.

### 2. Historical data limitations

The model depends on the completeness and quality of the historical earthquake catalogue.

The 2026 catalogue may be incomplete because the data collection period ends on 21 December 2026.

### 3. Temporal distribution shift

The model was trained using observations through 2017, while forecast features incorporate historical information through 2026.

This creates a potential temporal distribution shift. Further rolling-origin validation is needed to establish how well the model generalizes to more recent seismicity patterns.

### 4. Geographical limitations

A regular 2° × 2° grid does not represent equal geographical areas everywhere.

The physical area covered by each cell decreases towards the poles.

### 5. Incomplete risk factors

The current model focuses on historical seismicity and spatial neighbourhood activity.

It does not explicitly model:

- Fault geometry and tectonic stress.
- Ground composition and local geological conditions.
- Population exposure.
- Building quality and structural vulnerability.
- Infrastructure and economic exposure.
- Potential earthquake damage.

### 6. Location approximation

The place name shown for a selected geographical cell is obtained using its approximate centre coordinates.

It describes a nearby locality and does not necessarily identify the entire geographical cell.

### 7. Not an early-warning system

QuakeScope cannot detect an impending earthquake or provide actionable emergency warnings.

For official earthquake information and safety guidance, consult your national seismological agency and relevant disaster-management authorities.

---

## 🛣️ Future Improvements

Potential directions for further development include:

- Rolling-origin temporal validation.
- Improved spatial and temporal feature engineering.
- Comparison with additional machine learning models.
- PR-AUC and calibration evaluation.
- Incorporating geological and tectonic information.
- Better handling of spatial autocorrelation.
- Model inference API for generating updated forecasts.
- Historical forecast comparison and visualization.
- More detailed geographical drill-down.
- Automated forecast generation and data updates.

---

## 🙏 Acknowledgements

- **Earthquake data:** [USGS Earthquake Catalog](https://earthquake.usgs.gov/earthquakes/search/)
- **3D visualization:** [Globe.gl](https://github.com/vasturiano/globe.gl)
- **3D rendering:** [Three.js](https://threejs.org/)
- **Machine learning:** [scikit-learn](https://scikit-learn.org/)
- **Reverse geocoding:** [BigDataCloud](https://www.bigdatacloud.com/)

---

<div align="center">

### QuakeScope — Global Seismicity Outlook 2027

*Exploring historical seismicity through machine learning and interactive geographical visualization.*

If you find this project interesting, consider giving the repository a ⭐.

**Built as an experimental machine learning and geospatial visualization project.**

</div>