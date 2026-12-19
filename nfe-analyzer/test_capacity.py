import unittest
from threading import Barrier, Event
from concurrent.futures import ThreadPoolExecutor
from fastapi import HTTPException
from app.capacity import limited


class Capacity(unittest.TestCase):
    def test_abandoned_workers(self):
        gate, finish = Barrier(3), Event()

        @limited
        def work():
            gate.wait(5)
            finish.wait(5)

        with ThreadPoolExecutor(2) as pool:
            jobs = [pool.submit(work) for _ in range(2)]
            gate.wait(5)
            for job in jobs:
                self.assertFalse(job.cancel())
            try:
                with self.assertRaises(HTTPException) as err:
                    limited(lambda: None)()
                self.assertEqual(err.exception.status_code, 429)
            finally:
                finish.set()
        with self.assertRaises(ZeroDivisionError):
            limited(lambda: 1 / 0)()
        self.assertEqual(limited(lambda: 1)(), 1)
