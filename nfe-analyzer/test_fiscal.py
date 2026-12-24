import unittest
from app.nfe_parser import parse_single_nfe, NotNfeDocumentError
from app.fiscal.document import amount

KEY = '41261212ABC34501DE35550010000000011000000016'
def invoice(key=KEY, price='1.25'):
    return f"""<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe{key}" versao="4.00">
    <ide><mod>55</mod><nNF>1</nNF><tpAmb>2</tpAmb></ide><emit><xNome>Exemplo</xNome><CRT>1</CRT></emit>
    <det nItem="1"><prod><xProd>Amostra</xProd><CFOP>5102</CFOP><qCom>1</qCom><vUnCom>1.2500000000</vUnCom><vProd>{price}</vProd><indTot>1</indTot></prod>
    <imposto><IBSCBS><gIBSCBS><gIBSUF><vIBSUF>0.20</vIBSUF></gIBSUF><gIBSMun><vIBSMun>0.05</vIBSMun></gIBSMun><vIBS>0.25</vIBS></gIBSCBS>
    <gTribSN><gIBSSN><vIBSSN>0.12</vIBSSN></gIBSSN></gTribSN></IBSCBS></imposto></det>
    <total><ICMSTot><vProd>{price}</vProd><vDesc>0.00</vDesc><vNF>{price}</vNF></ICMSTot><ISSQNtot><vISS>0.08</vISS></ISSQNtot></total>
    <pag><detPag><vPag>1.00</vPag></detPag><detPag><vPag>0.25</vPag></detPag></pag></infNFe></NFe>
    <protNFe><infProt><tpAmb>2</tpAmb><chNFe>{key}</chNFe><nProt>123</nProt><cStat>100</cStat></infProt></protNFe></nfeProc>""".encode()

class Fiscal(unittest.TestCase):
    def test_historical_payment_sequence(self):
        import xml.etree.ElementTree as ET
        from app.nfe_normalizer import extract_payments
        info=ET.fromstring('<infNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="3.10">'
                           '<pag><tPag>01</tPag><vPag>40.00</vPag></pag>'
                           '<pag><tPag>02</tPag><vPag>60.00</vPag></pag></infNFe>')
        payments,change=extract_payments(info)
        self.assertIsNone(change)
        self.assertEqual([(p['tipoPagamento'],p['valorPagamento']) for p in payments],
                         [('01','40.00'),('02','60.00')])

    def test_item_group_boundaries(self):
        xml=invoice().replace(b'<prod>',b'<prod><extra><cProd>nested</cProd></extra>'
                            b'<other:cProd xmlns:other="urn:qa">foreign</other:cProd><cProd>0007</cProd>')
        xml=xml.replace(b'<imposto>',b'<imposto><vTotTrib>0.00</vTotTrib>'
                        b'<IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><vIPI>1.50</vIPI></IPITrib></IPI>')
        row=parse_single_nfe(xml)['nfe']['itens'][0]
        self.assertEqual(row['codigoProduto'],'0007')
        self.assertEqual(row['valorTributosAproximados'],'0.00')
        self.assertEqual(row['codigoEnquadramentoIPI'],'999')
        self.assertEqual(row['valorIPI'],'1.50')
        self.assertEqual(row['cstIPI'],'50')

    def test_amounts(self):
        n = parse_single_nfe(invoice().replace(b'</ide>', b'<dhEmi>2026-12-20T09:00:00-03:00</dhEmi></ide>'))['nfe']
        self.assertEqual(n['status'],'AUTORIZADA')
        i = n['itens'][0]
        self.assertEqual((i['valorIBSUF'],i['valorIBSMunicipio'],i['valorIBS']),('0.20','0.05','0.25'))
        self.assertEqual(i['valorUnitario'],'1.2500000000')
        self.assertEqual(n['vISSQN'],'0.08')
        self.assertEqual(n['vDesc'],'0.00')
        self.assertIsNone(n['vNFTot'])
        self.assertEqual(len(n['fiscal']['infNFe']['pag']['detPag']),2)
        self.assertEqual(n['checks']['items'][0][1]['state'],'match')
        self.assertIsNone(amount('NaN'))
        self.assertIsNone(amount(''))
    def test_mismatch(self):
        self.assertEqual(parse_single_nfe(invoice(price='9.00').replace(b'</ide>', b'<finNFe>1</finNFe></ide>'))['nfe']['checks']['items'][0][0]['state'],'difference')
        self.assertNotEqual(parse_single_nfe(invoice().replace(b'<tpAmb>2',b'<tpAmb>1',1))['nfe']['status'],'AUTORIZADA')
        with self.assertRaises(NotNfeDocumentError):
            parse_single_nfe(b'<outro><infNFe/></outro>')
    def test_arithmetic_only(self):
        from app.fiscal.document import tax_checks, reconcile
        t={'ICMS':{'ICMS51':{'CST':'51','vBC':'100','pICMS':'10','vICMSOp':'10','pDif':'20','vICMSDif':'2','vICMS':'8'}},
           'PIS':{'PISAliq':{'CST':'01','vBC':'100','pPIS':'1.65','vPIS':'1.65'}},
           'IBSCBS':{'gIBSCBS':{'gCBS':{'pCBS':'1','gRed':{'pRedAliq':'60','pAliqEfet':'0.4'}}}}}
        checks=tax_checks(t, model='55')
        self.assertEqual([r['state'] for r in checks],['match']*5)
        self.assertEqual(tax_checks({'IPI':{'IPITrib':{'vIPI':'10','pIPI':'5'}}})[0]['state'],'unavailable')
        r=reconcile({'@versao':'4.00','ide':{'mod':'55'},'det':[{'imposto':t,'prod':{'vDesc':'0.10'}}]*2,'total':{'ICMSTot':{'vICMS':'16','vDesc':'0.21'}}})
        self.assertEqual([x['state'] for x in r['document']],['difference','match','unavailable'])

    def test_reduced_bases_161(self):
        from app.fiscal.document import tax_checks
        from decimal import Decimal
        for key,expected in [('IBSUF','7.00'),('IBSMun','7.00'),('CBS','5.00')]:
            for gap in ('-0.02','-0.01','0','0.01','0.02'):
                section={'p'+key:'10','gDif':{'pDif':'10','vDif':'1.00'},
                         'v'+key:str(Decimal(expected)+Decimal(gap))}
                group={'vBC':'100','gRedBC':{'vRedBCIBS':'20','vRedBCCBS':'40'},'g'+key:section}
                rows=tax_checks({'IBSCBS':{'gIBSCBS':group}})
                self.assertEqual(rows[0]['state'],'match')
                self.assertEqual(rows[1]['state'],'match' if abs(Decimal(gap))<=Decimal('0.01') else 'difference')
                group['gRedBC']={'vRedBCIBS':'NaN','vRedBCCBS':'NaN'}
                self.assertEqual(tax_checks({'IBSCBS':{'gIBSCBS':group}})[1]['state'],'unavailable')

    def test_rtc_profile(self):
        from app.fiscal.document import tax_checks
        for key in ('IBSUF','IBSMun','CBS'):
            for value,state in [('0.98','difference'),('0.99','match'),('1.00','match'),('1.01','match'),('1.02','difference')]:
                section={'p'+key:'5','v'+key:value,'gRed':{'pAliqEfet':'2','pRedAliq':'60'},
                         'gDif':{'vDif':'0.5','pDif':'25'},'gDevTrib':{'vDevTrib':'0.5'}}
                group={'vBC':'100','g'+key:section}
                checks=tax_checks({'IBSCBS':{'gIBSCBS':group}})
                self.assertEqual(checks[-1]['state'],state)
                self.assertEqual(checks[0]['state'],'match')
                if key=='CBS':self.assertEqual(checks[1]['state'],'match')
                del group['vBC']
                self.assertEqual(tax_checks({'IBSCBS':{'gIBSCBS':group}})[-1]['state'],'unavailable')
        for diff,state in [('0.48','difference'),('0.49','match'),('0.50','match'),('0.51','match'),('0.52','difference')]:
            for key,rule in [('IBSUF','UB23-10'),('IBSMun','UB42-10'),('CBS','UB61-10')]:
                regular={'vBC':'100','g'+key:{'p'+key:'2','gDif':{'pDif':'25','vDif':diff}}}
                checks=tax_checks({'IBSCBS':{'gIBSCBS':regular}})
                row=next(x for x in checks if x['label'].startswith(rule))
                self.assertEqual(row['state'],state)
        g={'gCBS':{'pCBS':'10','gRed':{'pRedAliq':'40','pAliqEfet':'5.7000'}}}
        self.assertEqual(tax_checks({'IBSCBS':{'gIBSCBS':g}},{'pRedutor':'5'})[0]['state'],'match')
