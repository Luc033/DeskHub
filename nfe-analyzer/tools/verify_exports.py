"""Read back the exported bytes with independent parsers, including PDF text."""
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile
from pypdf import PdfReader
import csv,json,sys
root=Path(sys.argv[1])
for kind in ('invalid','conflict','both'):
 for scope in ('all','searched','page'):
    n=26 if scope=='all' else 1
    total='32.50' if n==26 else '1.25'
    file=lambda ext: root/(kind+'-'+scope+'.'+ext)
    obj=json.loads(file('json').read_text(encoding='utf8'))
    assert len(obj['rows'])==n and obj['metadados']['linhas']==n
    assert list(obj['totais'].values())==[total]
    assert obj['inconsistencias']['ilegíveis']==([] if kind=='conflict' else ['bad.xml'])
    files=[] if kind=='invalid' else ['first.xml','second.xml']
    assert sorted(obj['inconsistencias']['conflitos'])==files
    expected=files+obj['inconsistencias']['ilegíveis']
    def check_warning(text):
        assert ('XMLs ilegíveis: 1' in text)==(kind!='conflict')
        assert ('Conflitos: 1' in text)==(kind!='invalid')
        assert ('XMLs isolados: 2' in text)==(kind!='invalid')
    rows=[list(row.values()) for row in obj['rows']]
    assert rows[-1]==['0007','=1+1','1.2500000000','1.25']
    for ext,sep in [('csv',';'),('txt','\t')]:
        with file(ext).open(encoding='utf-8-sig',newline='') as f:
            table=list(csv.reader(f,delimiter=sep))
        assert table[1:n+1]==[[("'"+cell if cell.startswith('=') else cell) for cell in row] for row in rows]
        assert any(total in row[-1] or total in row[1] for row in table[n+1:])
        assert all(any(name in row[1] for row in table[n+1:]) for name in expected)
    with ZipFile(file('xlsx')) as z:
        xml=ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        sheet=[[''.join(cell.itertext()) for cell in row] for row in xml.findall('.//{*}row')]
        assert not xml.findall('.//{*}f')
        check_warning(sheet[0][0])
        assert sheet[2:n+2]==rows
        assert total in str(sheet[n+2:]) and all(name in str(sheet[n+2:]) for name in expected)
    pdf=' '.join(page.extract_text() for page in PdfReader(file('pdf')).pages)
    check_warning(pdf)
    assert pdf.count('1.2500000000')==n and pdf.count('0007')==n and '=1+1' in pdf
    assert all(name in pdf for name in expected) and total in pdf
    print(kind,scope,n,total,'JSON CSV TXT XLSX PDF OK')
