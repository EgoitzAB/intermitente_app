from sqlalchemy import Column, Integer, String, Boolean, DateTime
from database import Base
from datetime import datetime

class Status(Base):
    __tablename__ = "status"
    id = Column(Integer, primary_key=True, index=True)
    current_state = Column(String, default="FRIENDS")
    timestamp = Column(DateTime, default=datetime.utcnow)