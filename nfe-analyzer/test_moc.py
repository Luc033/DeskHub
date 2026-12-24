"""Fixed arithmetic examples for the DeskHub reader. No customer XML or production calculator for expectations."""
import unittest
from app.nfe_parser import parse_single_nfe
from test_fiscal import invoice
from test_sessions import batch, act, shutdown
from test_independent import xml, CASES, check


def sample(tax='', product='', purpose='1', total='', model='55', version='4.00', crt='3'):
    source = invoice(price='100.00').decode()
    start, end = source.index('<imposto>'), source.index('</imposto>')
    source = source[:start] + '<imposto>' + tax + source[end:]
    source = source.replace('<CRT>1', '<CRT>'+crt).replace('<mod>55', '<mod>'+model)
    source = source.replace('</ide>', f'<finNFe>{purpose}</finNFe></ide>')
    source = source.replace('versao="4.00"', f'versao="{version}"')
    source = source.replace('</prod>', product+'</prod>').replace('</ICMSTot>',total+'</ICMSTot>')
    return parse_single_nfe(source.encode())['nfe']


class ManualExamples(unittest.TestCase):
    def test_normal_note_cent_edges_and_historical_layouts(self):
        # 1 x 1.245 = 1.25 after rounding. Explicit five-point vector around 1.25.
        for layout in ('2.00', '3.10', '4.00'):
            for price, expected in [('1.23','difference'), ('1.24','match'), ('1.25','match'),
                                    ('1.26','match'), ('1.27','difference')]:
                source = invoice(price=price).decode().replace('1.2500000000','1.2450000000')
                source = source.replace('versao="4.00"',f'versao="{layout}"')
                source = source.replace('</ide>','<finNFe>1</finNFe></ide>')
                row = check(parse_single_nfe(source.encode())['nfe'], 'COM01')
                self.assertEqual((row['calculated'],row['state']), ('1.25',expected))
        for purpose in ('', '2','3','4','5','6'):
            self.assertEqual(check(sample(purpose=purpose),'COM01')['state'],'unavailable')
        self.assertEqual(check(sample(version='9.99'),'COM01')['state'],'unavailable')

    def test_moc_n17_and_w04(self):
        for cst in ('00','10','20','70'):
            for value, expected in [('17.98','difference'),('17.99','match'),('18.01','match'),('18.02','difference')]:
                group = (f'<ICMS><ICMS{cst}><CST>{cst}</CST><vBC>100.00</vBC><pICMS>18</pICMS>'
                         f'<vICMS>{value}</vICMS></ICMS{cst}></ICMS>')
                row = check(sample(group),'ICM01')
                self.assertEqual((row['state'],row['calculated']),(expected,'18.00'))
                self.assertEqual(check(sample(group,purpose='2'),'ICM01')['state'],'unavailable')
        for cst in ('40','41','50'):
            raw = invoice().decode()
            detail = raw[raw.index('<det '):raw.index('</det>')+6]
            def item(n, tag, code, value):
                group = f'<ICMS><ICMS{tag}><CST>{code}</CST><vICMS>{value}</vICMS></ICMS{tag}></ICMS>'
                return detail.replace('nItem="1"',f'nItem="{n}"').replace('<imposto>', '<imposto>'+group)
            # Sentinel 90 must not contaminate W04 even on a malformed historical item.
            source = raw.replace(detail,item(1,'00','00','18.00')+item(2,'40',cst,'90.00'))
            source = source.replace('</ICMSTot>', '<vICMS>18.00</vICMS></ICMSTot>')
            rows = parse_single_nfe(source.encode())['nfe']['checks']['document']
            row = next(r for r in rows if r['label'].startswith('SUM-vICMS '))
            self.assertEqual((row['calculated'],row['state']),('18.00','match'))

    def test_deferred_icms_and_sn(self):
        tax = ('<ICMS><ICMS51><CST>51</CST><vBC>250</vBC><pICMS>18</pICMS>'
               '<vICMSOp>45.00</vICMSOp><pDif>33.33</pDif><vICMSDif>15.00</vICMSDif>'
               '<vICMS>30.00</vICMS></ICMS51></ICMS>')
        for key, expected in [('ICM01','45.00'),('ICM02','15.00'),('ICM03','30.00')]:
            self.assertEqual(check(sample(tax),key)['calculated'],expected)
            self.assertEqual(check(sample(tax,model='65'),key)['state'],'unavailable')
        for crt in ('1','2','4'):
            group = '<ICMS><ICMSSN900><CSOSN>900</CSOSN><vBC>100</vBC><pICMS>18</pICMS><vICMS>18</vICMS></ICMSSN900></ICMS>'
            self.assertEqual(check(sample(group,crt=crt),'ICM01')['state'],'unavailable')

    def test_percent_and_quantity_are_distinct(self):
        for tag, group, cst, rate, expected, label in [
                ('PIS','PISAliq','01','1.65','4.13','PIS01'),
                ('COFINS','COFINSAliq','02','7.60','19.00','COF01'),
                ('IPI','IPITrib','50','5','12.50','IPI01')]:
            tax = (f'<{tag}><{group}><CST>{cst}</CST><vBC>250</vBC><p{tag}>{rate}</p{tag}>'
                   f'<v{tag}>{expected}</v{tag}></{group}></{tag}>')
            self.assertEqual(check(sample(tax),label)['calculated'],expected)
            quantity = tax.replace('<vBC>250</vBC>', '<qBCProd>50</qBCProd><vAliqProd>2</vAliqProd>')
            self.assertEqual(check(sample(quantity),label)['state'],'unavailable')

    def test_cutoff_and_incomplete_data(self):
        source = xml(CASES[-1])
        for invalid in (source.replace(b'2026-12-20',b'2026-12-13'),
                        source.replace(b'2026-12-20',b'2026-02-30'),
                        source.replace(b'4.00"',b'3.10"'),
                        source.replace(b'Usado>2',b'Usado>1'),
                        source.replace(b'2000.00',b'12000.00'),
                        source.replace(b'<pRedutor>5</pRedutor>',b'')):
            row = check(parse_single_nfe(invalid)['nfe'],'UB35-10')
            self.assertEqual((row['state'],row['calculated']),('unavailable',None))
        for date in (b'2026-12-14',b'2027-02-28',b'2027-03-01'):
            note = parse_single_nfe(source.replace(b'2026-12-20',date))['nfe']
            self.assertEqual(check(note,'UB35-10')['state'],'match')
            self.assertEqual(check(note,'UB35-10')['reference'],'NT 2025.002 v1.62 · UB35-10')

    def test_explicit_totals(self):
        tax = ('<ICMS><ICMS10><CST>10</CST><vICMS>5</vICMS><vICMSST>2</vICMSST>'
               '<vFCP>1</vFCP><vFCPST>3</vFCPST></ICMS10></ICMS>')
        product = '<vFrete>4</vFrete><vSeg>5</vSeg><vOutro>6</vOutro><vDesc>0</vDesc>'
        totals = '<vFrete>4</vFrete><vSeg>5</vSeg><vOutro>6</vOutro><vICMS>5</vICMS><vST>2</vST><vFCP>1</vFCP><vFCPST>3</vFCPST>'
        rows = sample(tax,product,total=totals)['checks']['document']
        self.assertEqual([r['state'] for r in rows],['match']*9)
        for code, tag in [('40','vICMSDeson'),('60','vFCPSTRet')]:
            tax = f'<ICMS><ICMS{code}><CST>{code}</CST><{tag}>1.25</{tag}></ICMS{code}></ICMS>'
            row = sample(tax,total=f'<{tag}>1.26</{tag}>')['checks']['document'][0]
            self.assertEqual((row['state'], row['difference']),('difference','0.01'))
        self.assertEqual(sample()['checks']['document'][-1]['state'],'unavailable')

    def test_unknown_purpose_in_batch_and_export(self):
        self.addCleanup(shutdown)
        for purpose, expected in [('', 'Não conferido'), ('1','Sim'), ('2','Não conferido')]:
            raw = invoice(price='9.00').replace(b'</ide>', f'<finNFe>{purpose}</finNFe></ide>'.encode())
            session = batch(raw)
            for op in ('query','export'):
                result = act(session, op, scope='item',columns=['diferenca'],visible=['diferenca'])
                self.assertEqual(result['rows'][0]['diferenca'], expected)
