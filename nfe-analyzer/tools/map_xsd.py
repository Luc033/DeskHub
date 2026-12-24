"""Build the offline fiscal field inventory from official local packages."""
import hashlib
import json
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
import subprocess
legacy = subprocess.check_output(['git','show','8fbd044:nfe-analyzer/app/nfe_normalizer.py'],cwd=root).decode()
fields = {}
sources = {}
historical={'p6v':'2.00','p8i2':'3.10'}
for rev in ('p6v','p8i2','b130','h103','i102','i103'):
    file = (root.parent/'report/311' if rev in historical else Path(sys.argv[1]))/(rev+'.zip')
    sources[rev] = hashlib.sha256(file.read_bytes()).hexdigest()
    types = {}
    with ZipFile(file) as z:
        version=historical.get(rev,'4.00')
        layout = next(x for x in z.namelist() if x.endswith(f'/leiauteNFe_v{version}.xsd'))
        for x in z.namelist():
            if x.rsplit('/',1)[0] != layout.rsplit('/',1)[0] or not x.endswith('.xsd'):
                continue
            tree = ET.fromstring(z.read(x))
            for e in tree.iter():
                e.tag = e.tag.split('}')[-1]
            types.update({e.get('name'):e for e in tree if e.get('name')})

    def walk(node, path='', choice=False):
        for e in node:
            if e.tag in ('sequence','choice','all','complexContent','complexType','extension'):
                walk(e,path,choice or e.tag=='choice')
            if e.tag not in ('element','attribute') or not e.get('name'):
                continue
            key = path + ('/' if path else '') + ('@' if e.tag=='attribute' else '') + e.get('name')
            name = e.get('type','')
            t = types.get(name,e)
            doc = ' '.join(e.findtext('annotation/documentation','').split())
            label = re.split(r'[\n;]|\. | [0-9]+=| \([0-9]+-',doc)[0][:110] or e.get('name')
            group = t.find('.//sequence') is not None or t.find('.//choice') is not None
            typ = 'group' if group else name or next((r.get('base') for r in t.iter('restriction')),None) or 'text'
            card = (('0' if e.get('use')!='required' else '1') if e.tag=='attribute' else e.get('minOccurs','1'))+'..'+e.get('maxOccurs','1')
            variants = fields.setdefault(key,[])
            data = [typ,card,choice,label]
            if variants and variants[-1][1:]==data:
                variants[-1][0].append(rev)
            else:
                variants.append([[rev],*data])
            if group:
                walk(t,key)
    walk(types['TNFe'])
    if 'TProtNFe' in types:
        walk(types['TProtNFe'],'protNFe')
    print(rev,len(fields))
out = root/'app/fiscal/fields.json'
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(fields,ensure_ascii=False,separators=(',',':')).replace(']],"',']],\n"'),'utf8')
import csv
with (root.parent/'docs/3.11-inventario.csv').open('w',encoding='utf8',newline='') as f:
    w = csv.writer(f,delimiter=';',lineterminator='\n')
    w.writerow(['caminho','versões','tipo','cardinalidade local','alternativa','descrição','tag no legado (indício)','escopo','apresentação planejada','visibilidade'])
    for k,variants in fields.items():
        for revs,typ,card,ch,label in variants:
            w.writerow([k,','.join(revs),typ,card,ch,label,'sim' if '"'+k.split('/')[-1]+'"' in legacy else 'revisar','item' if k.startswith('infNFe/det/') else 'nota','tabela' if card[-1]!='1' else 'grade','presente ou aplicável no completo'])
(root.parent/'docs/3.11-fontes.json').write_text(json.dumps(sources,indent=2),'utf8')

def precision(typ):
    match=re.match(r'TDec_?[0-9]{2}v?([0-9]{2})(?:[a_]([0-9]{2}))?',typ)
    return int(match[2] or match[1]) if match else None

def can_sum(path,typ):
    tag=path.rsplit('/',1)[-1]
    if not typ.startswith('TDec') or not tag.startswith('v') or tag.startswith(('vUn','vAliq')):
        return False
    parts=path.split('/')
    for n in range(1,len(parts)+1):
        group='/'.join(parts[:n])
        if group!='infNFe/det' and group in fields and fields[group][-1][2].split('..')[-1]!='1':
            return False
    return True

schema = {}
for key, variants in fields.items():
    if '/' not in key: continue
    parent, tag = key.rsplit('/',1)
    _, typ, card, choice, label = variants[-1]
    schema.setdefault(parent,{})[tag] = dict(label=label,choice=choice,group=typ=='group',type=typ,
        versions=[rev for variant in variants for rev in variant[0]],cardinality=card,
        precision=precision(typ),sum=can_sum(key,typ))
(root.parent/'frontend/src/features/nfe/catalog.json').write_text(json.dumps(schema,ensure_ascii=False,indent=1),'utf8')
