from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, Optional
import time

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# MEMORIA RAM DEL SERVIDOR
# Estructura: { "uuid-de-la-pareja": { "state": "FRIENDS", "timestamp": 12345678 } }
sessions: Dict[str, dict] = {}

class StatusUpdate(BaseModel):
    pair_id: str
    action: str  # "request", "accept", "reset"

@app.get("/status/{pair_id}")
async def get_status(pair_id: str):
    # Si la pareja no existe en memoria, asumimos que son amigos (estado por defecto)
    return sessions.get(pair_id, {"state": "FRIENDS", "timestamp": time.time()})

@app.post("/status/update")
async def update_status(update: StatusUpdate):
    # Lógica de estados
    current = sessions.get(update.pair_id, {}).get("state", "FRIENDS")
    new_state = current

    if update.action == "request":
        new_state = "PENDING"
    elif update.action == "accept":
        new_state = "COUPLE"
    elif update.action == "reset": # Romper o rechazar
        new_state = "FRIENDS"

    # Guardamos en memoria RAM
    sessions[update.pair_id] = {
        "state": new_state,
        "timestamp": time.time()
    }
    
    return sessions[update.pair_id]