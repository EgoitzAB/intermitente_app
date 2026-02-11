from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Optional
import time

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- CONFIGURACIÓN DE REGLAS (LO NUEVO) ---
MAX_QUEUE_SIZE = 5          # Máximo 5 mensajes pendientes
MAX_MESSAGE_AGE = 36 * 3600 # 36 horas en segundos

# MEMORIA RAM DEL SERVIDOR
# Estructura: { "uuid": { "state": "FRIENDS", "timestamp": 123, "messages": [] } }
sessions: Dict[str, dict] = {}

# --- TUS MODELOS ORIGINALES + EL NUEVO PARA MENSAJES ---

class StatusUpdate(BaseModel):
    pair_id: str
    action: str  # "request", "accept", "reset"

class MessageInput(BaseModel):
    pair_id: str
    content: str # Aquí llegará el TEXTO CIFRADO
    sender: str

# --- FUNCIONES AUXILIARES (NUEVO) ---

def cleanup_messages(pair_id):
    """Borra mensajes viejos (>36h) sin tocar el estado"""
    if pair_id not in sessions:
        return
    
    current_time = time.time()
    existing_msgs = sessions[pair_id].get("messages", [])
    
    # Filtramos solo los mensajes jóvenes
    valid_messages = [
        m for m in existing_msgs
        if current_time - m["timestamp"] < MAX_MESSAGE_AGE
    ]
    sessions[pair_id]["messages"] = valid_messages

# --- ENDPOINTS ---

@app.post("/status/update")
async def update_status(update: StatusUpdate):
    # Recuperamos sesión o creamos nueva con default WAITING si es la primera vez
    current_session = sessions.get(update.pair_id, {"state": "WAITING", "messages": []}) # <--- CAMBIO AQUÍ (Default WAITING)
    current_state = current_session.get("state", "WAITING") # <--- CAMBIO AQUÍ
    
    new_state = current_state

    # --- AÑADE ESTO ---
    if update.action == "wait":   # Inicializar
        new_state = "WAITING"
    # ------------------
    elif update.action == "request":
        new_state = "PENDING"
    elif update.action == "accept":
        new_state = "COUPLE"
    elif update.action == "reset": 
        new_state = "FRIENDS"

    current_session["state"] = new_state
    current_session["timestamp"] = time.time()
    
    sessions[update.pair_id] = current_session
    
    return sessions[update.pair_id]

# TAMBIÉN CAMBIA EL GET PARA QUE EL DEFECTO SEA WAITING
@app.get("/status/{pair_id}")
async def get_status(pair_id: str):
    cleanup_messages(pair_id)
    # Si no existe, devolvemos WAITING en vez de FRIENDS
    session = sessions.get(pair_id, {"state": "WAITING", "timestamp": time.time(), "messages": []}) # <--- CAMBIO AQUÍ
    
    response = session.copy()
    if pair_id in sessions:
        sessions[pair_id]["messages"] = [] 
        
    return response

@app.post("/messages/send")
async def send_message(msg: MessageInput):
    # Si la pareja no existe, la inicializamos
    if msg.pair_id not in sessions:
        sessions[msg.pair_id] = {"state": "FRIENDS", "messages": []}
    
    # 1. Limpiamos mensajes caducados
    cleanup_messages(msg.pair_id)
    
    # 2. REGLA DEL 5: Comprobamos si el buzón está lleno
    current_queue = len(sessions[msg.pair_id].get("messages", []))
    
    if current_queue >= MAX_QUEUE_SIZE:
        # Error 429: Too Many Requests (Buzón lleno)
        raise HTTPException(status_code=429, detail="Buzón lleno")

    # 3. Guardamos el mensaje (Contenido cifrado)
    if "messages" not in sessions[msg.pair_id]:
        sessions[msg.pair_id]["messages"] = []

    sessions[msg.pair_id]["messages"].append({
        "content": msg.content,
        "sender": msg.sender,
        "timestamp": time.time()
    })
    
    return {"status": "sent", "queue": current_queue + 1}