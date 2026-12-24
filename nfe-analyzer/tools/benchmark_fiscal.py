"""Run from the analyzer directory with python -m tools.benchmark_fiscal."""
from time import perf_counter
from app.sessions.manager import shutdown
from test_fiscal import invoice, KEY
from test_sessions import batch, act


def fixture(i):
    prefix = KEY[:25]+str(i).zfill(9)+KEY[34:-1]
    total = sum((ord(c)-48)*(2+j%8) for j,c in enumerate(prefix[::-1]))
    digit = 11-total%11
    return invoice(prefix+str(0 if digit>=10 else digit)).replace(
        b'<nNF>1</nNF>',f'<nNF>{i}</nNF>'.encode())


def main():
    docs = [fixture(i) for i in range(1,2001)]
    start = perf_counter()
    try:
        session = batch(*docs)
        imported = perf_counter()
        k='infNFe/det/prod/vProd'
        result = act(session,'query',scope='item',grouped=True,groups=['status'],
                     metrics=[k],columns=['numero'])
        queried = perf_counter()
        assert result['documents']==2000 and result['totals'][k]=='2500.00',result['totals']
        print('2000 XMLs / import %.3fs / query %.3fs' % (imported-start,queried-imported))
    finally:
        shutdown()


if __name__ == '__main__':
    main()
