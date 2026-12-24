"""One live analysis per account. Pending uploads never replace the active one."""
from contextlib import contextmanager
import json
from pathlib import Path
from secrets import token_hex
from tempfile import TemporaryDirectory
from threading import RLock, Event, Thread
from time import monotonic
import zlib
from fastapi import HTTPException
from app.nfe_parser import parse_nfe_zip, BatchInspectionError

lock = RLock()
sessions = {}
MAX_SESSION = 384 * 1024**2
MAX_STORAGE = 1536 * 1024**2

def require(ok, msg="Consulta inválida.", status=422):
    if not ok:
        raise HTTPException(status, msg)

class Session:
    def __init__(self, owner):
        self.owner = owner
        self.id = token_hex(16)
        self.root = TemporaryDirectory(prefix="dh-fiscal-")
        self.used = self.revision = self.busy = 0
        self.start = self.last = monotonic()
        self.active = False
        self.selected = {}
        self.index = {}
        self.mutex = RLock()
        self.base = None

    def store(self, note, raw):
        key = token_hex(12)
        note['source'] = raw.decode('utf-8-sig',errors='replace')
        data = zlib.compress(json.dumps(note,ensure_ascii=False).encode(),1)
        with lock:
            self.used += len(data)
            if self.used > MAX_SESSION or sum(x.used for x in sessions.values()) > MAX_STORAGE:
                raise BatchInspectionError("Espaço temporário insuficiente.")
        (Path(self.root.name)/key).write_bytes(data)
        ref=dict(id=key,**{k:note[k] for k in ('arquivo','chave','ambiente','status','numero','serie','vNF','dataEmissao','quantidadeItens')})

        self.index[key]=ref
        return ref

    def lookup(self,key):
        ref=self.index.get(key)
        require(ref,'Documento indisponível.',404)
        return ref

    def read(self, ref):
        path = Path(self.root.name)/ref['id']
        note = json.loads(zlib.decompress(path.read_bytes()))
        note['status'] = ref['status']
        return note

    def notes(self):
        return self.data['nfes']+list(self.selected.values())

    def unresolved(self):
        return {str(i):v for i,v in enumerate(self.data['conflicts']) if str(i) not in self.selected}

    def report(self):
        conflicts = self.unresolved()
        return dict(id=self.id,revision=self.revision,active=self.active,
                    documents=self.notes(),conflicts=conflicts,
                    **{k:self.data[k] for k in ('errors','duplicates','otherXmls','metadata','cancellations')})

def discard(s):
    sessions.pop(s.id,None)
    s.root.cleanup()

def sweep():
    with lock:
        now = monotonic()
        for s in list(sessions.values()):
            if not s.busy and (now-s.last>=1800 or now-s.start>=7200):
                discard(s)

def current(owner):
    return next((s for s in sessions.values() if s.owner==owner and s.active),None)

def activate(s):
    with lock:
        old = current(s.owner)
        require(not s.active and s.base==((old.id,old.revision) if old else None),
                "A análise anterior mudou. Importe novamente.",409)
        require(not old or not old.busy,"Há uma consulta em andamento.",409)
        if old:
            discard(old)
        s.active = True

def prepare(owner, file, limits, *, staged=False):
    sweep()
    with lock:
        require(not any(x.owner==owner and not x.active and x.busy for x in sessions.values()),
                "Importação em andamento.",409)
        for x in list(sessions.values()):
            if x.owner==owner and not x.active:
                discard(x)
        s = Session(owner)
        old = current(owner)
        if old:
            s.base=(old.id,old.revision)
        sessions[s.id]=s
        s.busy=1
    try:
        s.data=parse_nfe_zip(file,limits['maxXmlFiles'],limits['maxUncompressedBytes'],
                             limits['maxSingleXmlBytes'],sink=s.store)
        require(s.data['nfes'] or s.data['conflicts'] or s.data['cancellations'],
                "Nenhuma nota ou evento utilizável. A análise anterior foi mantida.")
        cancelled={(e["ambiente"],e["chave"]) for e in s.data["cancellations"] if e["confirmado"]}
        for group in s.data["conflicts"]:
            for ref in group:
                if (ref["ambiente"],ref["chave"]) in cancelled:
                    ref['status']='CANCELADA'
        if not staged and not s.data['errors']:
            activate(s)
        return s.report()
    except Exception:
        with lock:
            discard(s)
        raise
    finally:
        with lock:
            s.last=monotonic()
            s.busy-=1

@contextmanager
def access(owner,sid,active=True):
    sweep()
    with lock:
        require(isinstance(sid,str) and len(sid)==32)
        s=sessions.get(sid)
        require(s and s.owner==owner and s.active==active,
                "Análise indisponível ou expirada. Importe novamente.",410)
        s.busy+=1
    try:
        with s.mutex:
            require(sessions.get(sid) is s and s.active==active,"Sessão alterada.",409)
            s.last=monotonic()
            yield s
    finally:
        with lock:
            s.busy-=1

stop=Event()
def monitor():
    while not stop.wait(30):
        sweep()
def start():
    stop.clear()
    Thread(target=monitor,daemon=True).start()
def shutdown():
    stop.set()
    with lock:
        for s in list(sessions.values()):
            if not s.busy:
                discard(s)
