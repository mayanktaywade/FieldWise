# Fieldwise — crop yield forecasting prototype

A small full-stack educational prototype based on the project presentation. The frontend is a responsive static site; the backend trains a scikit-learn Random Forest model and serves predictions through FastAPI.

> **Learning demo only.** Training records are generated and are not farm observations. The model has not been validated for any location or season. Do not use its estimates to make agricultural or financial decisions.

## Project layout

```text
frontend/       Static responsive interface for Vercel
backend/        FastAPI API and synthetic-data Random Forest model for Render
```

## Run locally

Requirements: Python 3.10 or later.

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Then open `frontend/index.html` in a browser. The UI calls `http://localhost:8000` by default when served locally from a file or another local origin. API documentation is available at `http://localhost:8000/docs`.

The five input features are crop, soil type, rainfall (250–1,400 mm), temperature (15–36 °C), and soil moisture (20–85%). The API trains on 90 reproducible synthetic records, uses an 80/20 split (random state 42), one-hot encodes categories, and fits a 150-tree Random Forest.

## Push to GitHub

Create an empty GitHub repository, then from this project folder run the following in a terminal with Git installed (or use VS Code's Source Control panel):

```powershell
git init -b main
git add .
git commit -m "Add crop yield forecasting prototype"
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPOSITORY>.git
git push -u origin main
```

## Deploy the backend to Render

1. Push this project to a GitHub repository.
2. In Render, create a **Blueprint** from that repository; the root `render.yaml` configures the service to use `backend` as its root directory.
3. Set `ALLOWED_ORIGINS` to the exact deployed Vercel origin, such as `https://your-project.vercel.app` (no trailing slash). For local development, the default allows all origins.
4. Wait for the service health check at `/api/health` to pass. Copy the Render service URL.

## Deploy the frontend to Vercel

1. Import the same GitHub repository into Vercel.
2. Set the **Root Directory** to `frontend` and deploy it as a static site; no build command is needed.
3. In `frontend/config.js`, set `window.CROP_API_URL` to the Render service URL (for example `https://crop-yield-api.onrender.com`), then commit and push that change so Vercel redeploys.
4. Set the Render `ALLOWED_ORIGINS` value to the deployed Vercel origin and redeploy the backend if you changed it.

Check the frontend’s API indicator for **MODEL READY**. If the service is asleep on Render’s free tier, its first request can take a little while to wake up.

## API

- `GET /api/health` — service health
- `GET /api/model-info` — sample size, crop averages, and held-out demo metrics
- `POST /api/predict` — prediction for the five input features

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
