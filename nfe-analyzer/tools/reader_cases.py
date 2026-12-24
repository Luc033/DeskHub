"""Prepare actual reader payloads from test XML, without an operational data source."""
import sys,json
from pathlib import Path
from app.nfe_parser import parse_single_nfe
def collect(folder):
    notes={}
    for file in ['schema-fixtures.json','history.json']:
        for key,xml in json.loads((folder/file).read_text('utf8')).items():
            source='<NFe xmlns="http://www.portalfiscal.inf.br/nfe">'+xml+'</NFe>'
            note=parse_single_nfe(source.encode())['nfe']
            note['source']=source
            notes[key]=note
    assert len(notes)==97
    return notes
if __name__=='__main__':
    print(json.dumps(collect(Path(sys.argv[1]))))
