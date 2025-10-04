from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import pandas as pd
import numpy as np
from datetime import datetime
from typing import List, Dict, Any

app = FastAPI(title="Dutch Bros Forecasting API", version="1.0.0", debug=True)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

# Load models
try:
    baseline_model = joblib.load("./xgboost_baseline.pkl")
    residual_model = joblib.load("./xgboost_residual.pkl")
    print("Models loaded successfully")
except Exception as e:
    print(f"Error loading models: {e}")
    baseline_model = None
    residual_model = None

# Pydantic models for request/response
class PredictionRequest(BaseModel):
    data: List[Dict[str, Any]]

class PredictionResponse(BaseModel):
    prediction: List[float]
    baseline_prediction: List[float]
    residual_prediction: List[float]

@app.get("/", response_class=HTMLResponse)
async def home():
    """Serve the main HTML page"""
    try:
        with open("templates/index.html", "r") as f:
            return HTMLResponse(content=f.read())
    except FileNotFoundError:
        return HTMLResponse(content="<h1>Index.html not found</h1>", status_code=404)

@app.post("/predict", response_model=PredictionResponse)
async def predict_api(request: PredictionRequest):
    """
    Predict Dutch Bros sales using XGBoost ensemble model
    """
    try:
        if baseline_model is None or residual_model is None:
            raise HTTPException(status_code=500, detail="Models not loaded")

        # Convert JSON to DataFrame
        input_df = pd.DataFrame(request.data)
        print(input_df.dtypes)
        # Generate baseline predictions
        baseline_predictions = baseline_model.predict(input_df)
        print(f"baseline:{baseline_predictions}")
        
        # Generate residual predictions
        residual_predictions = residual_model.predict(input_df)
        print(f"residual: {residual_predictions}")
        
        # Combine predictions (baseline + residual)
        final_predictions = baseline_predictions + residual_predictions
        
        return PredictionResponse(
            prediction=final_predictions.tolist(),
            baseline_prediction=baseline_predictions.tolist(),
            residual_prediction=residual_predictions.tolist()
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "models_loaded": baseline_model is not None and residual_model is not None,
        "timestamp": datetime.now().isoformat()
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)