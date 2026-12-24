"""Offline historical XML fixtures. Only infNFe is being validated."""
from tools.schema_cases import validator,sample,base,ET
import json,re
out=base/'report/311'
packages={
 'p6v':('2.00','2b58407a7da708c2f767a3b02a6934498f6f4ba0ab5381adb5d788f0177fd744'),
 'p8i2':('3.10','4089e22ea8ce88d56d33c36bda41f4f8ef517992cd93b197d22f83b84624fb30')}
def historical(model,crt,layout):
    s=ET.tostring(sample(model,crt),encoding='unicode')
    s=s.replace('versao="4.00"',f'versao="{layout}"').replace('<natOp>Venda teste</natOp>','<natOp>Venda teste</natOp><indPag>0</indPag>')
    s=s.replace('SEM GTIN','')
    s=re.sub(r'<v(FCP|FCPST|FCPSTRet|IPIDevol)>[^<]*</v\1>','',s)
    s=re.sub('<pag>.*?</pag>', '<pag><tPag>01</tPag><vPag>100.00</vPag></pag>' if model=='65' else '',s)
    if layout=='2.00':
        s=s.replace('<dhEmi>2026-12-01T10:00:00-03:00</dhEmi>','<dEmi>2026-12-01</dEmi>')
        for key in ['idDest','indFinal','indPres','indIEDest','vICMSDeson']:
            s=re.sub(f'<{key}>.*?</{key}>','',s)
        s=s.replace('</dest>','<enderDest><xLgr>Rua Dois</xLgr><nro>2</nro><xBairro>Bairro</xBairro><cMun>4106902</cMun><xMun>Curitiba</xMun><UF>PR</UF></enderDest><IE/></dest>')
    year = '2014' if layout=='2.00' else '2016'
    root = ET.fromstring(s.replace('2026-12-',year+'-12-').encode())
    prefix = '41'+year[-2:]+root.get('Id')[7:-1]
    digit=11-sum(int(c)*(2+i%8) for i,c in enumerate(prefix[::-1]))%11
    check=str(0 if digit>9 else digit)
    root.set('Id','NFe'+prefix+check)
    root.find('.//{*}cDV').text=check
    return root
if __name__=='__main__':
    cases={}
    for package,(layout,digest) in packages.items():
        schema=validator(out/(package+'.zip'),digest,layout)
        for model in (['55'] if layout=='2.00' else ['55','65']):
            for crt in (1,2,3):
                root=historical(model,crt,layout)
                schema.assertValid(root)
                cases[f'{package}-{model}-{crt}-base']=ET.tostring(root,encoding='unicode')
                root.find('.//{*}vProd').text='NaN'
                assert not schema(root)
    (out/'history.json').write_text(json.dumps(cases),'utf8')
    print(len(cases),'historical valid and invalid controls')
