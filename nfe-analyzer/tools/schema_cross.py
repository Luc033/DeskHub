"""Re-read the externally XSD-checked synthetic cases through user-facing read paths."""
from json import loads,dumps
from pathlib import Path
from sys import argv
from app.nfe_parser import parse_single_nfe
from app.sessions.manager import shutdown
from test_sessions import batch,act

def verify(f):
    cases=loads(Path(f).read_text('utf8'))
    assert len(cases) in (9,88,97)
    if len(argv)>2:
        cases.update(loads(Path(argv[2]).read_text('utf8')))
        assert len(cases)==97
    mapping={}
    for test,info in cases.items():
        version,model,crt,profile=test.split('-')
        raw=('<NFe xmlns="http://www.portalfiscal.inf.br/nfe">'+info+'</NFe>').encode()
        single=parse_single_nfe(raw)['nfe']
        assert single['chaveValida'] and single['status']=='PENDENTE'
        assert single['modelo']==model and single['fiscal']['infNFe']['emit']['CRT']==crt
        if version=='p8i2' and model=='65':
            assert [p['valorPagamento'] for p in single['pagamentos']]==['100.00']
        item=single['itens'][0]
        if profile=='quantidade':
            assert [item[k] for k in ['valorIPI','valorII','valorIOF','valorPIS','valorCOFINS']]==['5.00','12.00','1.00','3.00','3.00']
        if profile=='diferimento':
            assert item['valorICMSDiferido']=='4.50' and item['valorICMS']=='13.50'
        if profile=='st':
            assert item['valorICMSST']=='9.00' and item['valorFCPST']=='3.00'
        if profile=='isento':
            assert item['valorICMSDesonerado']=='18.00'
        if profile=='mono':
            assert single['fiscal']['infNFe']['det']['imposto']['ICMS']['ICMS02']['vICMSMono']=='10.00'
        s=batch(raw)
        doc=act(s,'document',ref=s['documents'][0]['id'])
        assert doc['source'].encode()==raw and doc['fiscal']==single['fiscal']
        assert doc['checks']==single['checks']
        from xml.etree import ElementTree as ET
        values={}
        def collect(node,key):
            for tag,value in node.attrib.items():
                values.setdefault(key+'/@'+tag,[]).append(value)
            if not len(node):values.setdefault(key,[]).append((node.text or '').strip())
            for sub in node:collect(sub,key+'/'+sub.tag.split('}')[-1])
        collect(ET.fromstring(info),'infNFe')
        for scope in ('note','item'):
            cols=[k for k in values if k.startswith('infNFe/det/')==(scope=='item')]
            for i in range(0,len(cols),50):
                fields=cols[i:i+50]
                opts=dict(scope=scope,columns=fields,statuses=['PENDENTE'])
                expected={k:' | '.join(values[k]) for k in fields}
                for action in ('query','export'):
                    out=act(s,action,**opts)
                    assert out['count']==1
                    for k,v in expected.items():
                        assert out['rows'][0][k]==v,(test,k,v,out['rows'][0][k])
                        if action=='export':mapping.setdefault(k,[]).append(test)
    print(dumps(mapping))
if __name__=='__main__':
    try:verify(argv[1])
    finally:shutdown()
