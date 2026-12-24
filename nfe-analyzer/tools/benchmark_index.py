"""Compare one exact projected field with SQLite over the same corpus, no real XML."""
from io import BytesIO
from json import dumps
from pathlib import Path
from sqlite3 import connect
from tempfile import TemporaryDirectory
from time import perf_counter
from zipfile import ZipFile, ZIP_DEFLATED
from tools.benchmark_complex import complex_xml
from app.sessions.manager import prepare, sessions, shutdown
from test_sessions import act

def run():
    zip_data=BytesIO()
    with ZipFile(zip_data,'w',ZIP_DEFLATED) as archive:
        for n in range(1,13):
            archive.writestr(f'{n}.xml',complex_xml(n,100))
    s=prepare('tester',zip_data,dict(maxXmlFiles=2000,maxUncompressedBytes=250*1024**2,maxSingleXmlBytes=10*1024**2))
    session=sessions[s['id']]
    field='infNFe/det/cstCsosn'
    money='infNFe/det/prod/vProd'
    opts=dict(scope='item',columns=[money],filters=[dict(key=field,op='eq',value='00')],size=25)
    start=perf_counter()
    for _ in range(3):
        result=act(s,'query',**opts)
        assert (result['count'],result['totals'][money])==(408,'510.00')
    direct=perf_counter()-start
    with TemporaryDirectory() as d:
        file=Path(d)/'probe.db'
        start=perf_counter()
        db=connect(file)
        db.execute('create table items (doc text, item int, cst text, cents int)')
        from decimal import Decimal
        for ref in session.notes():
            rows=session.read(ref)['itens']
            db.executemany('insert into items values(?,?,?,?)',(
                (ref['id'],i,v['cstCsosn'],int(Decimal(v['valorProduto'])*100)) for i,v in enumerate(rows)))
        db.execute('create index by_cst on items(cst)')
        db.commit()
        indexed=perf_counter()
        for _ in range(3):
            assert db.execute('select count(*),sum(cents) from items where cst=?',('00',)).fetchone()==(408,51000)
            assert len(db.execute('select * from items where cst=? limit 25',('00',)).fetchall())==25
        done=perf_counter()
        db.close()
        print(dumps(dict(items=1200,repetitions=3,scanSeconds=direct,projectionSeconds=indexed-start,
            sqliteSeconds=done-indexed,additionalBytes=file.stat().st_size,compressedBytes=session.used)))
if __name__=='__main__':
    try:run()
    finally:shutdown()
