"""Bounded asynchronous preparation. Only a browser acknowledgement swaps the active lot."""
from secrets import token_hex
from shutil import copyfileobj
from tempfile import TemporaryFile
from threading import Thread
from time import monotonic
from fastapi import HTTPException
from app.capacity import reserve, release
from app.nfe_parser import BatchInspectionError
from .manager import access, lock, prepare, require

_jobs = {}


def expire():
    with lock:
        for ticket, job in list(_jobs.items()):
            if 'finished' in job and monotonic() - job['finished'] >= 1800:
                del _jobs[ticket]


def _run(job, stream, limits):
    try:
        with stream:
            result = prepare(job['owner'], stream, limits, staged=True)
        outcome = {'session': result['id']}
    except HTTPException as err:
        outcome = {'error': (err.status_code, err.detail)}
    except BatchInspectionError as err:
        outcome = {'error': (422, str(err))}
    except Exception:
        outcome = {'error': (503, 'Falha na preparação do lote. A análise anterior foi preservada.')}
    finally:
        release()
    with lock:
        job.update(outcome, finished=monotonic())


def submit(owner, stream, limits):
    expire()
    job = dict(owner=owner)
    ticket = token_hex(16)
    with lock:
        for key, prior in list(_jobs.items()):
            if prior['owner'] == owner:
                require('finished' in prior, 'Importação em andamento.', 409)
                del _jobs[key]
        require(len(_jobs) < 256, 'Aguarde as análises em andamento.', 429)
        reserve()
        _jobs[ticket] = job
    temp = None
    try:
        # FastAPI closes the UploadFile on return. The worker owns a private copy.
        temp = TemporaryFile()
        stream.seek(0)
        copyfileobj(stream, temp, length=256 * 1024)
        temp.seek(0)
        Thread(target=_run, args=(job, temp, limits), daemon=True).start()
    except Exception as exc:
        with lock:
            _jobs.pop(ticket, None)
        release()
        if temp is not None:
            temp.close()
        raise HTTPException(503, 'Não foi possível preparar o arquivo temporário.') from exc
    return dict(ticket=ticket)


def progress(owner, ticket):
    expire()
    with lock:
        require(isinstance(ticket, str))
        job = _jobs.get(ticket)
        require(job and job['owner'] == owner, 'Importação indisponível ou expirada.', 410)
        if 'finished' not in job:
            return dict(ticket=ticket)
        if 'error' in job:
            raise HTTPException(*job['error'])
        sid = job['session']
    with access(owner, sid, active=False) as session:
        return session.report()
