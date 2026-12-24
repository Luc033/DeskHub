"""Offline checks of infNFe (excluding envelope, signature and protocol). QA-only lxml."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
from copy import deepcopy
from lxml import etree as ET
import json,sys

NS='http://www.portalfiscal.inf.br/nfe'
XS='{http://www.w3.org/2001/XMLSchema}'
base=Path(__file__).resolve().parents[2]
hashes=json.loads((base/'docs/3.11-fontes.json').read_text())
class Local(ET.Resolver):
    def __init__(self,files):
        self.files=files
    def resolve(self,url,public_id,context):
        return self.resolve_string(self.files[url.split('/')[-1]],context)

def validator(filename,expected,layout="4.00"):
    assert sha256(filename.read_bytes()).hexdigest()==expected
    with ZipFile(filename) as z:
        path=next(k for k in z.namelist() if k.endswith(f'/leiauteNFe_v{layout}.xsd'))
        files={Path(k).name:z.read(k) for k in z.namelist() if k.endswith('.xsd') and Path(k).parent==Path(path).parent}
    parser=ET.XMLParser(no_network=True,resolve_entities=False)
    parser.resolvers.add(Local(files))
    schema=ET.fromstring(files[Path(path).name],parser)
    element=deepcopy(schema.find(f"{XS}complexType[@name='TNFe']/{XS}sequence/{XS}element[@name='infNFe']"))
    for k in ['minOccurs','maxOccurs']:element.attrib.pop(k,None)
    # Avoid global QName collisions with constraints still declared inside TNFe.
    for node in element.iter():
        if node.tag in (XS+'unique', XS+'key', XS+'keyref'):
            node.set('name','qa_'+node.get('name'))
            if node.get('refer'):node.set('refer','qa_'+node.get('refer'))
    schema.append(element)
    return ET.XMLSchema(schema)

def sample(model,crt):
    prefix='41261212345678000190'+model+'001000000001112345678'
    assert len(prefix)==43
    dv=11-sum(int(c)*(2+i%8) for i,c in enumerate(prefix[::-1]))%11
    key=prefix+str(0 if dv>9 else dv)
    group = ('<ICMSSN102><orig>0</orig><CSOSN>102</CSOSN></ICMSSN102>' if crt in (1,4) else
             '<ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>100.00</vBC><pICMS>18.00</pICMS><vICMS>18.00</vICMS></ICMS00>')
    bc,icms=('0.00','0.00') if crt in (1,4) else ('100.00','18.00')
    return ET.fromstring(f"""<infNFe xmlns="{NS}" versao="4.00" Id="NFe{key}">
    <ide><cUF>41</cUF><cNF>12345678</cNF><natOp>Venda teste</natOp><mod>{model}</mod><serie>1</serie><nNF>1</nNF>
    <dhEmi>2026-12-01T10:00:00-03:00</dhEmi><tpNF>1</tpNF><idDest>1</idDest><cMunFG>4106902</cMunFG>
    <tpImp>{4 if model=='65' else 1}</tpImp><tpEmis>1</tpEmis><cDV>{key[-1]}</cDV><tpAmb>2</tpAmb><finNFe>1</finNFe>
    <indFinal>1</indFinal><indPres>1</indPres><procEmi>0</procEmi><verProc>QA</verProc></ide>
    <emit><CNPJ>12345678000190</CNPJ><xNome>Teste sintetico</xNome><enderEmit><xLgr>Rua Exemplo</xLgr><nro>1</nro>
    <xBairro>Centro</xBairro><cMun>4106902</cMun><xMun>Curitiba</xMun><UF>PR</UF><CEP>80000000</CEP></enderEmit><IE>1234567890</IE><CRT>{crt}</CRT></emit>
    <dest><CPF>12345678909</CPF><xNome>CONSUMIDOR TESTE</xNome><indIEDest>9</indIEDest></dest>
    <det nItem="1"><prod><cProd>0001</cProd><cEAN>SEM GTIN</cEAN><xProd>Teste</xProd><NCM>61091000</NCM><CFOP>5102</CFOP>
    <uCom>UN</uCom><qCom>1.0000</qCom><vUnCom>100.0000000000</vUnCom><vProd>100.00</vProd><cEANTrib>SEM GTIN</cEANTrib>
    <uTrib>UN</uTrib><qTrib>1.0000</qTrib><vUnTrib>100.00</vUnTrib><indTot>1</indTot></prod>
    <imposto><ICMS>{group}</ICMS><PIS><PISNT><CST>07</CST></PISNT></PIS><COFINS><COFINSNT><CST>07</CST></COFINSNT></COFINS></imposto></det>
    <total><ICMSTot><vBC>{bc}</vBC><vICMS>{icms}</vICMS><vICMSDeson>0.00</vICMSDeson><vFCP>0.00</vFCP><vBCST>0.00</vBCST>
    <vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>100.00</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg>
    <vDesc>0.00</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol><vPIS>0.00</vPIS><vCOFINS>0.00</vCOFINS>
    <vOutro>0.00</vOutro><vNF>100.00</vNF></ICMSTot></total><transp><modFrete>9</modFrete></transp>
    <pag><detPag><tPag>01</tPag><vPag>60.00</vPag></detPag><detPag><tPag>01</tPag><vPag>40.00</vPag></detPag></pag>
    </infNFe>""".encode())

def rich(info,revision):
    reduction='<gRedBC><vRedBCIBS>20.00</vRedBCIBS><vRedBCCBS>40.00</vRedBCCBS></gRedBC>' if revision.startswith('i') else ''
    ibs,cbs=('0.08','0.54') if reduction else ('0.10','0.90')
    s=ET.tostring(info,encoding='unicode')
    s=s.replace('</ide>','<NFref><refNFe>'+'41261212345678000190550010000000021000000014'+'</refNFe></NFref></ide>')
    s=s.replace('<indIEDest>','<enderDest><xLgr>Rua Dois</xLgr><nro>2</nro><xBairro>Bairro</xBairro><cMun>4106902</cMun><xMun>Curitiba</xMun><UF>PR</UF><CEP>80000000</CEP></enderDest><indIEDest>')
    s=s.replace('</dest>','<email>fiscal@example.invalid</email></dest><autXML><CPF>12345678909</CPF></autXML>')
    s=s.replace('<CFOP>','<CEST>0100100</CEST><CFOP>').replace('<indTot>','<vFrete>1.00</vFrete><vSeg>0.50</vSeg><vDesc>2.00</vDesc><vOutro>0.50</vOutro><indTot>')
    s=s.replace('</prod>',('<rastro><nLote>A</nLote><qLote>0.500</qLote><dFab>2026-01-01</dFab><dVal>2027-01-01</dVal></rastro>'*2)+'</prod>')
    s=s.replace('<ICMS>','<vTotTrib>12.00</vTotTrib><ICMS>')
    s=s.replace('<PISNT><CST>07</CST></PISNT>','<PISAliq><CST>01</CST><vBC>100.00</vBC><pPIS>1.65</pPIS><vPIS>1.65</vPIS></PISAliq>')
    s=s.replace('<COFINSNT><CST>07</CST></COFINSNT>','<COFINSAliq><CST>01</CST><vBC>100.00</vBC><pCOFINS>7.60</pCOFINS><vCOFINS>7.60</vCOFINS></COFINSAliq>')
    s=s.replace('</imposto>',f'''<ICMSUFDest><vBCUFDest>99.00</vBCUFDest><vBCFCPUFDest>90.00</vBCFCPUFDest>
    <pFCPUFDest>2.00</pFCPUFDest><pICMSUFDest>18.00</pICMSUFDest><pICMSInter>12.00</pICMSInter><pICMSInterPart>100.00</pICMSInterPart>
    <vFCPUFDest>1.80</vFCPUFDest><vICMSUFDest>5.94</vICMSUFDest><vICMSUFRemet>0.00</vICMSUFRemet></ICMSUFDest>
    <IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>100.00</vBC>{reduction}
    <gIBSUF><pIBSUF>0.1000</pIBSUF><vIBSUF>{ibs}</vIBSUF></gIBSUF><gIBSMun><pIBSMun>0.0000</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>
    <vIBS>{ibs}</vIBS><gCBS><pCBS>0.9000</pCBS><vCBS>{cbs}</vCBS></gCBS></gIBSCBS></IBSCBS></imposto>''')
    s=s.replace('</transp>','<vol><qVol>1</qVol><esp>Caixa</esp><pesoL>1.000</pesoL><pesoB>1.100</pesoB></vol>'*2+'</transp>')
    s=s.replace('</total>','<retTrib><vRetPIS>1.00</vRetPIS><vRetCOFINS>2.00</vRetCOFINS><vRetCSLL>3.00</vRetCSLL><vBCIRRF>10.00</vBCIRRF><vIRRF>1.00</vIRRF></retTrib></total>')
    s=s.replace('</pag>','</pag><infAdic><infCpl>Teste de textos longos '+('A'*480)+'</infCpl></infAdic>')
    return ET.fromstring(s.encode())

def variants(root):
    """Isolated structure combinations, not tax advice or authorized invoices."""
    import re
    base=ET.tostring(root,encoding='unicode')
    variants={
        'mono':'<ICMS02><orig>0</orig><CST>02</CST><qBCMono>10.0000</qBCMono><adRemICMS>1.0000</adRemICMS><vICMSMono>10.00</vICMSMono></ICMS02>',
        'diferimento':'<ICMS51><orig>0</orig><CST>51</CST><modBC>3</modBC><vBC>100.00</vBC><pICMS>18.00</pICMS><vICMSOp>18.00</vICMSOp><pDif>25.00</pDif><vICMSDif>4.50</vICMSDif><vICMS>13.50</vICMS></ICMS51>',
        'st':'<ICMS10><orig>0</orig><CST>10</CST><modBC>3</modBC><vBC>100.00</vBC><pICMS>18.00</pICMS><vICMS>18.00</vICMS><modBCST>4</modBCST><pMVAST>50.00</pMVAST><vBCST>150.00</vBCST><pICMSST>18.00</pICMSST><vICMSST>9.00</vICMSST><vBCFCPST>150.00</vBCFCPST><pFCPST>2.00</pFCPST><vFCPST>3.00</vFCPST></ICMS10>',
        'isento':'<ICMS40><orig>0</orig><CST>40</CST><vICMSDeson>18.00</vICMSDeson><motDesICMS>9</motDesICMS></ICMS40>',
    }
    for key,tax in variants.items():
        s=re.sub('<ICMS>.*?</ICMS>','<ICMS>'+tax+'</ICMS>',base,flags=re.S)
        if key=='isento':s=s.replace('<indIEDest>9','<indIEDest>2')
        yield key,ET.fromstring(s.encode())
    s=base.replace('</ICMS>','</ICMS><IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><qUnid>1.0000</qUnid><vUnid>5.0000</vUnid><vIPI>5.00</vIPI></IPITrib></IPI><II><vBC>100.00</vBC><vDespAdu>0.00</vDespAdu><vII>12.00</vII><vIOF>1.00</vIOF></II>')
    for family in ('PIS','COFINS'):
        s=re.sub('<'+family+'NT>.*?</'+family+'NT>',f'<{family}Qtde><CST>03</CST><qBCProd>2.0000</qBCProd><vAliqProd>1.5000</vAliqProd><v{family}>3.00</v{family}></{family}Qtde>',s)
    yield 'quantidade',ET.fromstring(s.encode())
    s=base.replace('<CPF>12345678909</CPF>','<idEstrangeiro>AB123456</idEstrangeiro>').replace('<idDest>1','<idDest>3').replace('<CFOP>5102','<CFOP>7102')
    yield 'exterior',ET.fromstring(s.encode())

def run():
    passed={}
    for version,digest in hashes.items():
        if version in ("p6v","p8i2"):continue
        validate=validator(Path(sys.argv[1])/(version+'.zip'),digest)
        for model in ['55','65']:
            for crt in range(1,5):
                doc=sample(model,crt)
                validate.assertValid(doc)
                invalid=deepcopy(doc)
                invalid.find('.//{*}vProd').text='NaN'
                assert not validate(invalid)
                for profile,info in [('base',doc),('rich',rich(doc,version))]:
                    validate.assertValid(info)
                    passed[f'{version}-{model}-{crt}-{profile}']=ET.tostring(info,encoding='unicode')
        for kind,info in variants(sample('55',3)):
            validate.assertValid(info)
            passed[f'{version}-55-3-{kind}']=ET.tostring(info,encoding='unicode')
    print('infNFe valid',len(passed),'invalid controls',32)
    (base/'report/311/schema-fixtures.json').write_text(json.dumps(passed),'utf8')
if __name__=='__main__':run()
