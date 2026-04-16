from enum import Enum

from pydantic import BaseModel


class TaskStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class TaskState(BaseModel):
    task_id: str
    status: TaskStatus
    file_name: str
    atom_count: int = 0
    error: str | None = None
