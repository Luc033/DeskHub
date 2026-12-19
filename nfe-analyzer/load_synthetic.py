# Isolated Linux smoke test, no network, no production data.
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Lock
from time import perf_counter, process_time, sleep
import resource
from fastapi import HTTPException
from app.capacity import limited
from app.nfe_parser import parse_single_nfe, SingleNfeParseError

gate = Barrier(8)
active = peak = 0
lock = Lock()


@limited
def parse():
    global active, peak
    with lock:
        active += 1
        peak = max(peak, active)
    try:
        sleep(.1)
        try:
            parse_single_nfe(xml_content=b'<invalid>' * 1024, filename='test.xml')
        except SingleNfeParseError:
            return 422
    finally:
        with lock:
            active -= 1


def send(_):
    gate.wait(10)
    try:
        return parse()
    except HTTPException as err:
        return err.status_code


start, cpu = perf_counter(), process_time()
with ThreadPoolExecutor(8) as pool:
    codes = list(pool.map(send, range(8)))
assert peak == 2 and active == 0 and codes.count(429) == 6
assert parse() == 422
print('peak', peak, 'busy', codes.count(429), 'elapsed_ms', round(1000*(perf_counter()-start)),
      'cpu_ms', round(1000*(process_time()-cpu),2), 'rss_KiB',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
