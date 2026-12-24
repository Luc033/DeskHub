"""Only run on the dedicated 2 MiB tmpfs probe container."""
import errno
import os
from pathlib import Path
from test_sessions import batch,act
from test_fiscal import invoice
from app.sessions.manager import sessions

stat=os.statvfs('/tmp')
assert stat.f_blocks*stat.f_frsize==2*1024**2
assert not list(Path('/tmp').iterdir())
old=batch(invoice())
with open('/tmp/full','wb',buffering=0) as fill:
    try:
        for i in range(513):
            fill.write(b'0'*4096)
    except OSError as e:
        assert e.errno==errno.ENOSPC
    else:raise AssertionError('No saturation')
    try:batch(invoice(price='4.00'))
    except OSError as e:assert e.errno==errno.ENOSPC
    else:raise AssertionError('Replacement should fail')
    assert list(sessions)==[old['id']]
    assert act(old,'query',columns=['numero'])['count']==1
    assert len(list(Path('/tmp').glob('dh-fiscal-*')))==1
print('ENOSPC preserved existing session and removed failed staging area',flush=True)
os._exit(0)
