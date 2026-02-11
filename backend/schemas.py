from pydantic import BaseModel
from datetime import datetime

class StatusBase(BaseModel):
    current_state: str

class StatusCreate(StatusBase):
    pass

class StatusOut(StatusBase):
    id: int
    timestamp: datetime

    class Config:
        from_attributes = True
