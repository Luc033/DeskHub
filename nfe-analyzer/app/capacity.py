from functools import wraps
from threading import BoundedSemaphore

from fastapi import HTTPException

# A single uvicorn worker. The executing thread owns the slot even
# if the HTTP task is no longer waiting for its result.
_slots = BoundedSemaphore(2)


def limited(fn):
    @wraps(fn)
    def execute(*args, **kwargs):
        if not _slots.acquire(blocking=False):
            raise HTTPException(status_code=429, detail="Aguarde as análises em andamento.")
        try:
            return fn(*args, **kwargs)
        finally:
            _slots.release()
    return execute
