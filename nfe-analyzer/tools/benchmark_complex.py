"""Run with python -m tools.benchmark_complex from nfe-analyzer on Linux."""
from io import BytesIO
import json
from pathlib import Path
from resource import getrusage, RUSAGE_SELF
from time import perf_counter,process_time
from zipfile import ZipFile,ZIP_DEFLATED
from tools.benchmark_fiscal import fixture
from test_sessions import act
from app.sessions.manager import prepare,sessions,shutdown
from fastapi import HTTPException

def complex_xml(number,n):
    source=fixture(number).decode()
    before,rest=source.split('<det nItem="1">')
    template,after=rest.split('</det>')
    blocks=[]
    for j in range(n):
        tax=['<ICMS00><CST>00</CST><vBC>1.25</vBC><pICMS>16</pICMS><vICMS>0.20</vICMS></ICMS00>',
             '<ICMSSN102><CSOSN>102</CSOSN></ICMSSN102>',
             '<ICMS51><CST>51</CST><vICMSOp>0.20</vICMSOp><pDif>25</pDif><vICMSDif>0.05</vICMSDif><vICMS>0.15</vICMS></ICMS51>'][j%3]
        tax='<ICMS>'+tax+'</ICMS><PIS><PISAliq><CST>01</CST><vBC>1.25</vBC><pPIS>1.6</pPIS><vPIS>0.02</vPIS></PISAliq></PIS>'
        block=template.replace('<imposto>','<imposto>'+tax).replace('Amostra',f'Produto {number}-{j}').replace('</prod>','<rastro><nLote>A</nLote></rastro><rastro><nLote>B</nLote></rastro></prod>')
        blocks.append(f'<det nItem="{j+1}">'+block+'</det>')
    return (before+''.join(blocks)+after.replace('1.25',str(n*125//100)+'.'+str(n*125%100).zfill(2))).encode()

def run(count=101,items=991):
    data=BytesIO()
    with ZipFile(data,'w',ZIP_DEFLATED) as z:
        for i in range(count):z.writestr(f'{i}.xml',complex_xml(i+1,items))
    start=perf_counter()
    cpu=process_time()
    s=prepare('tester',data,dict(maxXmlFiles=2000,maxUncompressedBytes=250*1024**2,maxSingleXmlBytes=10*1024**2))
    imported=perf_counter()
    assert len(s['documents'])==count
    tmp=Path(sessions[s['id']].root.name)
    space=sum(x.stat().st_size for x in tmp.iterdir())
    k='infNFe/det/prod/vProd'
    options=dict(scope='item',columns=['numero',k],page=4000,size=25)
    r=act(s,'query',**options)
    assert r['count']==count*items and len(r['rows'])==min(25,count*items-100000)
    assert r['totals'][k]=='125113.75',r['totals']
    paged=perf_counter()
    g=act(s,'query',scope='item',columns=['numero'],grouped=True,groups=['infNFe/det/cstCsosn'],metrics=[k])
    grouped=perf_counter()
    assert g['count']==3 and g['totals']==dict(count=str(count*items),**r['totals'])
    try:act(s,'export',range='all',**options)
    except HTTPException as err:assert err.status_code==422
    else:raise AssertionError('unbounded export')
    end=perf_counter()
    shutdown()
    assert not tmp.exists()
    print(json.dumps(dict(rows=r['count'],zipBytes=len(data.getvalue()),tempBytes=space,
        peakRSSKiB=getrusage(RUSAGE_SELF).ru_maxrss,cpuSeconds=process_time()-cpu,
        importSeconds=imported-start,pageSeconds=paged-imported,groupSeconds=grouped-paged,
        refusalSeconds=end-grouped,totalSeconds=end-start,cleaned=True)))
if __name__=='__main__':
    try:run()
    finally:shutdown()
