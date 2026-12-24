# FieldWise — Crop Yield Forecasting Prototype

FieldWise is an educational full-stack crop-yield forecasting demo. Its static frontend collects crop and field conditions; a FastAPI backend predicts estimated yield with a scikit-learn Random Forest model.

> **Educational use only.** The model uses generated synthetic records, not farm observations, and has not been validated for any region or season. Do not use its estimates to make agricultural, financial, or input-purchase decisions.

## Live links

- **GitHub repository:** [mayanktaywade/FieldWise](https://github.com/mayanktaywade/FieldWise)
- **Render API:** [fieldwise-uyv5.onrender.com](https://fieldwise-uyv5.onrender.com)
- **API health:** [ /api/health](https://fieldwise-uyv5.onrender.com/api/health)
- **Interactive API docs:** [ /docs](https://fieldwise-uyv5.onrender.com/docs)
- **Frontend:** Deployed separately on Vercel. Use the deployment URL shown in the Vercel project dashboard.

The API root (`/`) does not serve a homepage; a `{"detail":"Not Found"}` response there is expected. Use the endpoints above.

## Project structure

```text
FieldWise/
├── backend/
│   ├── app.py              # FastAPI API, generated data, and Random Forest model
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── app.js              # Form interactions and API requests
│   ├── config.js           # API base URL
│   ├── index.html          # Frontend page
│   ├── styles.css          # Responsive styling
│   └── vercel.json         # Vercel static-site settings
├── render.yaml             # Render Blueprint configuration
├── .gitignore
└── README.md
```

## How the demo works

The model has five inputs:

| Input | Allowed values |
| --- | --- |
| Crop | Wheat, Rice, Maize |
| Soil type | Loamy, Clay, Sandy |
| Rainfall | 250–1,400 mm |
| Temperature | 15–36 °C |
| Soil moisture | 20–85% |

The API generates 90 reproducible synthetic records, uses an 80/20 train/test split with `random_state=42`, one-hot encodes categories, and fits a 150-tree `RandomForestRegressor`. Predictions are returned in quintals per hectare and compared with that crop's average in the generated sample.

## Run locally

Requirements: Python 3.10 or later.

From the project root in PowerShell:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

The API is available at `http://localhost:8000`; its interactive docs are at `http://localhost:8000/docs`.

To make the frontend use the local API, temporarily set `window.CROP_API_URL = "";` in `frontend/config.js`, then open `frontend/index.html` in a browser. The frontend defaults to `http://localhost:8000` for a local file or localhost page. Restore the deployed Render URL in `config.js` before committing a production change.

## Deployment

### Backend — Render

The current API is deployed at `https://fieldwise-uyv5.onrender.com`.

For a manual Render Web Service, use:

- **Runtime:** Python
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health`

The root `render.yaml` can also be used to create a Render Blueprint. Set `ALLOWED_ORIGINS` to the exact Vercel production origin (no trailing slash). It may be `*` during initial setup, but replace it with the frontend origin after deployment.

### Frontend — Vercel

Import this GitHub repository into Vercel and configure:

- **Root Directory:** `frontend`
- **Framework Preset:** Other
- **Build Command:** leave empty
- **Output Directory:** `.`
- **Install Command:** leave empty

`frontend/config.js` must contain the deployed API base URL, without an `/api` suffix:

```js
window.CROP_API_URL = "https://fieldwise-uyv5.onrender.com";
```

Commit and push changes to the connected GitHub branch; Vercel redeploys automatically. Once the Vercel URL is available, set that exact URL as Render's `ALLOWED_ORIGINS` value and redeploy the API.

Render's free service may spin down while idle, so the first request after a pause can take longer.

## API reference

- `GET /api/health` — service health
- `GET /api/model-info` — crops, soil types, sample size, crop averages, and held-out metrics
- `POST /api/predict` — estimate yield for the five input features
- `GET /docs` — interactive Swagger UI

Example request:

```json
{
  "crop": "Wheat",
  "soil_type": "Loamy",
  "rainfall_mm": 600,
  "temperature_c": 25,
  "soil_moisture_pct": 50
}
```
