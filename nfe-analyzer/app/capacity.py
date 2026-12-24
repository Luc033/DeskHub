from functools import wraps
from threading import BoundedSemaphore

from fastapi import HTTPException

# A single uvicorn worker. The executing thread owns the slot even
# if the HTTP task is no longer waiting for its result.
_slots = BoundedSemaphore(2)


def reserve():
    if not _slots.acquire(blocking=False):
        raise HTTPException(status_code=429, detail="Aguarde as análises em andamento.")


def release():
    _slots.release()


def limited(fn):
    @wraps(fn)
    def execute(*args, **kwargs):
        reserve()
        try:
            return fn(*args, **kwargs)
        finally:
            release()
    return execute
