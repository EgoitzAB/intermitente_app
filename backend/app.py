from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List
import time
import uuid

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- CONFIGURACIÓN ---
MAX_QUEUE_SIZE = 5
MAX_MESSAGE_AGE = 36 * 3600

# MEMORIA RAM DEL SERVIDOR
sessions: Dict[str, dict] = {}


# --- MODELOS ---

class StatusUpdate(BaseModel):
    pair_id: str
    action: str

class MessageInput(BaseModel):
    pair_id: str
    content: str
    sender: str    # Ahora recibirá el user_id REAL

class MessageAck(BaseModel):
    pair_id: str
    user_id: str
    message_ids: List[str]


# --- FUNCIONES AUXILIARES ---

def get_or_create(pair_id: str) -> dict:
    """Obtiene la sesión o crea una nueva"""
    if pair_id not in sessions:
        sessions[pair_id] = {
            "state": "WAITING",
            "timestamp": time.time(),
            "messages": []
        }
    return sessions[pair_id]

def cleanup_messages(pair_id: str):
    """Borra mensajes viejos (>36h)"""
    if pair_id not in sessions:
        return
    now = time.time()
    sessions[pair_id]["messages"] = [
        m for m in sessions[pair_id].get("messages", [])
        if now - m["timestamp"] < MAX_MESSAGE_AGE
    ]


# --- ENDPOINTS ---

@app.post("/status/update")
async def update_status(update: StatusUpdate):
    session = get_or_create(update.pair_id)

    states = {
        "wait": "WAITING",
        "request": "PENDING",
        "accept": "COUPLE",
        "reset": "FRIENDS"
    }

    if update.action not in states:
        raise HTTPException(400, "Acción no válida")

    session["state"] = states[update.action]
    session["timestamp"] = time.time()

    return session


# NUEVO: Con user_id para filtrar mensajes
@app.get("/status/{pair_id}/{user_id}")
async def get_status(pair_id: str, user_id: str):
    cleanup_messages(pair_id)
    session = get_or_create(pair_id)

    # Solo mensajes que NO son tuyos
    your_messages = [
        m for m in session.get("messages", [])
        if m["sender"] != user_id
    ]

    # NO borramos aquí. Esperamos el ACK.
    return {
        "state": session["state"],
        "timestamp": session["timestamp"],
        "messages": your_messages
    }


# ANTIGUO: Sigue funcionando para status/update que no necesita mensajes
@app.get("/status/{pair_id}")
async def get_status_legacy(pair_id: str):
    cleanup_messages(pair_id)
    session = get_or_create(pair_id)

    return {
        "state": session["state"],
        "timestamp": session["timestamp"],
        "messages": []    # Sin user_id no devolvemos mensajes
    }


# NUEVO: Confirmar lectura
@app.post("/messages/ack")
async def ack_messages(ack: MessageAck):
    if ack.pair_id not in sessions:
        return {"status": "ok"}

    # Solo borramos los mensajes confirmados
    sessions[ack.pair_id]["messages"] = [
        m for m in sessions[ack.pair_id]["messages"]
        if m["id"] not in ack.message_ids
    ]

    return {"status": "ok"}


@app.post("/messages/send")
async def send_message(msg: MessageInput):
    session = get_or_create(msg.pair_id)
    cleanup_messages(msg.pair_id)

    if len(session.get("messages", [])) >= MAX_QUEUE_SIZE:
        raise HTTPException(429, "Buzón lleno")

    # Cada mensaje tiene ID único para el ACK
    session["messages"].append({
        "id": str(uuid.uuid4())[:8],
        "content": msg.content,
        "sender": msg.sender,
        "timestamp": time.time()
    })

    return {"status": "sent", "queue": len(session["messages"])}


@app.get("/health")
async def health():
    return {"status": "ok", "sessions": len(sessions)}