import os
from functools import lru_cache
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder


CROPS = ("Wheat", "Rice", "Maize")
SOILS = ("Loamy", "Clay", "Sandy")
CROP_BASELINES = {"Wheat": 24.72, "Rice": 34.34, "Maize": 32.29}
SOIL_EFFECTS = {"Loamy": 1.2, "Clay": 0.2, "Sandy": -1.4}
NUMERIC_FEATURES = ("rainfall_mm", "temperature_c", "soil_moisture_pct")
CATEGORICAL_FEATURES = ("crop", "soil_type")


def build_sample_data() -> pd.DataFrame:
    """Create the reproducible, synthetic records used by this classroom demo."""
    rng = np.random.default_rng(42)
    rows = []
    crop_optima = {
        "Wheat": (650, 22, 48),
        "Rice": (1100, 28, 72),
        "Maize": (800, 25, 55),
    }

    for crop in CROPS:
        rainfall_optimum, temperature_optimum, moisture_optimum = crop_optima[crop]
        for index in range(30):
            soil = SOILS[index % len(SOILS)]
            rainfall = float(rng.uniform(250, 1400))
            temperature = float(rng.uniform(15, 36))
            moisture = float(rng.uniform(20, 85))
            rain_effect = -3.0 * ((rainfall - rainfall_optimum) / 500) ** 2
            temperature_effect = -3.5 * ((temperature - temperature_optimum) / 10) ** 2
            moisture_effect = -2.0 * ((moisture - moisture_optimum) / 35) ** 2
            yield_q_ha = (
                CROP_BASELINES[crop]
                + SOIL_EFFECTS[soil]
                + rain_effect
                + temperature_effect
                + moisture_effect
                + float(rng.normal(0, 2.2))
            )
            rows.append(
                {
                    "crop": crop,
                    "soil_type": soil,
                    "rainfall_mm": round(rainfall, 1),
                    "temperature_c": round(temperature, 1),
                    "soil_moisture_pct": round(moisture, 1),
                    "yield_q_ha": round(max(1.0, yield_q_ha), 2),
                }
            )

    return pd.DataFrame(rows)


@lru_cache(maxsize=1)
def get_model_bundle():
    data = build_sample_data()
    features = list(CATEGORICAL_FEATURES + NUMERIC_FEATURES)
    x_train, x_test, y_train, y_test = train_test_split(
        data[features],
        data["yield_q_ha"],
        test_size=0.2,
        random_state=42,
    )
    preprocessing = ColumnTransformer(
        transformers=[
            ("categories", OneHotEncoder(handle_unknown="ignore"), list(CATEGORICAL_FEATURES)),
            ("numbers", "passthrough", list(NUMERIC_FEATURES)),
        ]
    )
    model = Pipeline(
        steps=[
            ("preprocessing", preprocessing),
            ("regressor", RandomForestRegressor(n_estimators=150, random_state=42)),
        ]
    )
    model.fit(x_train, y_train)
    test_predictions = model.predict(x_test)
    metrics = {
        "mae": round(float(mean_absolute_error(y_test, test_predictions)), 2),
        "r2": round(float(r2_score(y_test, test_predictions)), 3),
        "train_records": int(len(x_train)),
        "test_records": int(len(x_test)),
    }
    averages = data.groupby("crop")["yield_q_ha"].mean().round(2).to_dict()
    return model, metrics, averages


class PredictionRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    crop: Literal["Wheat", "Rice", "Maize"]
    soil_type: Literal["Loamy", "Clay", "Sandy"]
    rainfall_mm: float = Field(ge=250, le=1400)
    temperature_c: float = Field(ge=15, le=36)
    soil_moisture_pct: float = Field(ge=20, le=85)


app = FastAPI(
    title="Crop Yield Forecasting API",
    description="Educational crop-yield estimate using a reproducible synthetic dataset.",
    version="1.0.0",
)

configured_origins = os.getenv("ALLOWED_ORIGINS", "*")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in configured_origins.split(",") if origin.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/model-info")
def model_info():
    _, metrics, averages = get_model_bundle()
    return {
        "crops": list(CROPS),
        "soil_types": list(SOILS),
        "sample_records": 90,
        "metrics": metrics,
        "crop_averages": averages,
        "data_note": "All training records are generated for education, not collected from farms.",
    }


@app.post("/api/predict")
def predict(request: PredictionRequest):
    model, metrics, averages = get_model_bundle()
    features = pd.DataFrame(
        [
            {
                "crop": request.crop,
                "soil_type": request.soil_type,
                "rainfall_mm": request.rainfall_mm,
                "temperature_c": request.temperature_c,
                "soil_moisture_pct": request.soil_moisture_pct,
            }
        ]
    )
    predicted_yield = round(float(model.predict(features)[0]), 2)
    crop_average = float(averages[request.crop])
    difference = round(predicted_yield - crop_average, 2)
    comparison = "above" if difference > 0.05 else "below" if difference < -0.05 else "at"
    return {
        "predicted_yield_q_ha": predicted_yield,
        "crop_average_q_ha": round(crop_average, 2),
        "difference_q_ha": difference,
        "comparison": comparison,
        "metrics": metrics,
        "disclaimer": "Demo estimate from synthetic data; not a validated farm advisory.",
    }
