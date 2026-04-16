from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.routes.process import router as process_router
from src.routes.health import router as health_router

app = FastAPI(
    title="Lattice-GenKB Ingestion Service",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(process_router)
