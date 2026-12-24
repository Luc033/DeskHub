"""Evidence for structural probes. A path probe is not a valid fiscal invoice."""
from xml.etree import ElementTree as ET
from app.fiscal.document import FIELDS, inventory, NS
from app.sessions.query import values, additive
import json

def probe(path,kind):
    doc=ET.Element('nfeProc', xmlns=NS)
    nfe=ET.SubElement(doc,'NFe')
    node=doc if path.startswith('protNFe/') else nfe
    parts=path.split('/')
    for tag in parts:
        if tag.startswith('@'):
            node.set(tag[1:],'001')
        else:
            node=ET.SubElement(node,tag)
    example='001'
    if kind=='group':
        ET.SubElement(node,'probe').text='001'
        example='Presente'
    elif not parts[-1].startswith('@'):
        if kind.startswith('TDec'):
            example='1.25'
        node.text=example
    projected=inventory(ET.fromstring(ET.tostring(doc)))
    found=list(values(projected,parts))
    return dict(extracted=found==[example],sample=example,additive=additive(path))

def cross_check(evidence):
    from test_sessions import batch,act
    from test_fiscal import invoice
    from app.nfe_parser import parse_single_nfe
    from app.sessions.manager import shutdown
    from collections import defaultdict
    raw=invoice()
    expected=defaultdict(list)
    def collect(node,path):
        for name,v in node.attrib.items():
            expected[path+'/@'+name].append(v)
        if not len(node):
            expected[path].append(node.text)
        for sub in node:
            collect(sub,path+'/'+sub.tag.split('}')[-1])
    root=ET.fromstring(raw)
    collect(root.find('{*}NFe/{*}infNFe'),'infNFe')
    collect(root.find('{*}protNFe'),'protNFe')
    single=parse_single_nfe(raw)['nfe']
    try:
        session=batch(raw)
        note=act(session,'document',ref=session['documents'][0]['id'])
        assert note['source'].encode()==raw
        for key,parts in expected.items():
            if key not in evidence: continue
            want=' | '.join(parts)
            options=dict(columns=[key],scope='item' if key.startswith('infNFe/det/') else 'note')
            actual=[list(values(doc['fiscal'],key.split('/'))) for doc in (single,note)]
            assert actual==[parts,parts],(key,actual,parts)
            for action in ('query','export'):
                rows=act(session,action,**options)['rows']
                assert len(rows)==1 and rows[0][key]==want,(key,rows)
            evidence[key]['fixture']=want
        for key,probe_result in evidence.items():
            if 'fixture' in probe_result:continue
            # One synthetic addition per document. Deliberately not a schema-valid corpus.
            xml=ET.fromstring(raw)
            node=xml if key.startswith('protNFe') else xml.find('{*}NFe')
            names=key.split('/')
            for tag in names:
                if tag.startswith('@'):
                    node.set(tag[1:],'001')
                    break
                current=node.find('{*}'+tag)
                node=current if current is not None else ET.SubElement(node,'{'+NS+'}'+tag)
            target=probe_result['sample']
            if target=='Presente':
                if not len(node):ET.SubElement(node,'{'+NS+'}probe').text='001'
            elif not tag.startswith('@'):
                node.text=target
            sample=ET.tostring(xml,encoding='utf8')
            single=parse_single_nfe(sample)['nfe']
            s=batch(sample)
            saved=act(s,'document',ref=s['documents'][0]['id'])
            assert saved['source'].encode()==sample
            assert saved['fiscal']==single['fiscal'],key
            options=dict(columns=[key],scope='item' if key.startswith('infNFe/det/') else 'note')
            for action in ('query','export'):
                rows=act(s,action,**options)['rows']
                if len(rows)!=1 or not rows[0][key] or not all(x==target for x in rows[0][key].split(' | ')):
                    import sys
                    print('Divergência',key,rows,target,file=sys.stderr)
                    break
            else:
                probe_result['injected']=True
    finally:
        shutdown()

if __name__=='__main__':
    data={path:probe(path,revs[-1][1]) for path,revs in FIELDS.items()}
    cross_check(data)
    print(json.dumps(data))
    assert all(row.get('injected') or 'fixture' in row for row in data.values())
