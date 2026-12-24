"""Arithmetic fixtures with literal expectations, independent of the app's calculator.
See docs/3.11-rodada-9.md for the source, limits and hand calculations.
"""
from decimal import Decimal
import re
import unittest

from app.nfe_parser import parse_single_nfe
from test_fiscal import invoice
from test_sessions import act, batch, shutdown

# key, effective rate rule, deferred amount rule, final amount rule
RULES = [('IBSUF', 'UB28-10', 'UB23-10', 'UB35-10'),
         ('IBSMun', 'UB47-10', 'UB42-10', 'UB54-10'),
         ('CBS', 'UB66-10', 'UB61-10', 'UB67-10')]

# government reducer, rate after reduction, deferred, final IBS per jurisdiction, final CBS
CASES = [(None, None, None, '1000.00', '1000.00'),
         (None, None, '250.00', '548.50', '348.50'),
         (None, '6.0000', '150.00', '328.50', '208.50'),
         ('5', '5.7000', '142.50', '312.00', '198.00')]
GAPS = [('-0.02', 'difference'), ('-0.01', 'match'), ('0', 'match'),
        ('0.01', 'match'), ('0.02', 'difference')]


def xml(case, change=None, delta='0'):
    gov, effective, deferred, ibs, cbs = case
    def value(key, original):
        return str(Decimal(original) + Decimal(delta)) if key == change else original
    group = '<vBC>10000.00</vBC>'
    if deferred:
        group += '<gRedBC><vRedBCIBS>2000.00</vRedBCIBS><vRedBCCBS>4000.00</vRedBCCBS></gRedBC>'
    for key, red, diff, net in RULES:
        group += f'<g{key}><p{key}>10.0000</p{key}>'
        if deferred:
            group += f'<gDif><pDif>25</pDif><vDif>{value(diff, deferred)}</vDif></gDif>'
            group += '<gDevTrib><vDevTrib>1.50</vDevTrib></gDevTrib>'
        if effective:
            group += f'<gRed><pRedAliq>40</pRedAliq><pAliqEfet>{value(red, effective)}</pAliqEfet></gRed>'
        final = value(net, cbs if key == 'CBS' else ibs)
        group += f'<v{key}>{final}</v{key}></g{key}>'
    source = invoice().decode().replace('</ide>', '<dhEmi>2026-12-20T09:00:00-03:00</dhEmi></ide>')
    if deferred:
        source = source.replace('</prod>', '<indBemMovelUsado>2</indBemMovelUsado></prod>')
    if gov:
        source = source.replace('</ide>', f'<gCompraGov><pRedutor>{gov}</pRedutor></gCompraGov></ide>')
    return re.sub('<gIBSCBS>.*?</gIBSCBS>', '<gIBSCBS>'+group+'</gIBSCBS>', source, flags=re.S).encode()


def check(note, rule):
    rows = [r for r in note['checks']['items'][0] if r['label'].split()[0] == rule]
    if len(rows) != 1:
        raise AssertionError((rule, rows))
    return rows[0]


class Independent(unittest.TestCase):
    def tearDown(self):
        shutdown()

    def test_conditionals_across_reader_batch_and_export(self):
        for case in CASES:
            with self.subTest(case=case):
                raw = xml(case)
                one = parse_single_nfe(raw)['nfe']
                session = batch(raw)
                saved = act(session, 'document', ref=session['documents'][0]['id'])
                expected = {}
                for key, red, diff, net in RULES:
                    value = case[4] if key == 'CBS' else case[3]
                    for note in (one, saved):
                        for rule, target in [('RED01-'+key, case[1]), (diff, case[2]), (net, value)]:
                            if target is None:
                                self.assertFalse(any(r['label'].split()[0] == rule for r in note['checks']['items'][0]))
                            else:
                                row = check(note, rule)
                                self.assertEqual(row['state'], 'match', rule)
                                self.assertEqual(Decimal(row['calculated']), Decimal(target), rule)
                    path = 'infNFe/det/imposto/IBSCBS/gIBSCBS/g'+key+'/'
                    expected[path+'v'+key] = value
                    if case[1]:
                        expected[path+'gRed/pAliqEfet'] = case[1]
                    if case[2]:
                        expected[path+'gDif/vDif'] = case[2]
                for op in ('query', 'export'):
                    result = act(session, op, scope='item', columns=list(expected), visible=list(expected))
                    self.assertEqual(len(result['rows']), 1)
                    row = result['rows'][0].copy()
                    if op == 'query':
                        self.assertEqual(row.pop('_id'), session['documents'][0]['id'])
                        self.assertEqual(row.pop('_item'), '1')
                    self.assertEqual(row, expected)

    def test_signed_boundaries(self):
        for key, red, diff, net in RULES:
            for rule in (diff, net):
                for delta, state in GAPS:
                    with self.subTest(rule=rule, delta=delta):
                        row = check(parse_single_nfe(xml(CASES[-1], rule, delta))['nfe'], rule)
                        self.assertEqual(Decimal(row['difference']), Decimal(delta))
                        self.assertEqual(row['state'], state)
            for delta in ('-0.0001', '0.0001'):
                row = check(parse_single_nfe(xml(CASES[-1], red, delta))['nfe'], 'RED01-'+key)
                self.assertEqual(row['state'], 'difference', red)

    def test_four_places(self):
        source = xml(CASES[2]).replace(b'10.0000', b'1.2345').replace(b'>40<', b'>50<').replace(b'6.0000', b'0.6173')
        one = parse_single_nfe(source)['nfe']
        for key, red, _, _ in RULES:
            self.assertEqual(check(one, 'RED01-'+key)['calculated'], '0.6173', red)

    def test_substitution_reference(self):
        # NT 2018.004, P12-48 and P31. All variants except the DV control have a valid DV.
        original = '41261212345678000195650010000000011000000019'
        substitute = '41261212345678000195650010000000029000000020'
        note = invoice(original).replace(b'<mod>55', b'<mod>65')
        fields = (f'<tpAmb>2</tpAmb><chNFe>{original}</chNFe>'
                  '<tpEvento>110112</tpEvento><nSeqEvento>1</nSeqEvento>')
        for name, key in [('correct', substitute), ('missing', ''), ('same', original),
                          ('dv', substitute[:-1]+'1'), ('uf', '42261212345678000195650010000000029000000027'),
                          ('model', '41261212345678000195550010000000029000000027'), ('issuer', '41261212345678000196650010000000029000000021'),
                          ('emission', '41261212345678000195650010000000021000000024')]:
            ref = f'<chNFeRef>{key}</chNFeRef>' if key else ''
            event = (f'<procEventoNFe><evento><infEvento>{fields}<detEvento>{ref}</detEvento>'
                     f'</infEvento></evento><retEvento><infEvento>{fields}<nProt>91</nProt>'
                     '<cStat>135</cStat></infEvento></retEvento></procEventoNFe>').encode()
            for pair in [(note, event), (event, note)]:
                with self.subTest(case=name, event_first=pair[0] == event):
                    session = batch(*pair)
                    status = 'CANCELADA' if name == 'correct' else 'AUTORIZADA'
                    doc = session['documents'][0]
                    self.assertEqual(doc['status'], status)
                    self.assertEqual(act(session, 'document', ref=doc['id'])['status'], status)

    def test_protocol_by_layout_uf_and_period(self):
        # Verify that a reported status survives projection. Not a reconstruction of
        # a state's legal rules. Generate numeric DVs using a fixed weight vector.
        states = '11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 31 32 33 35 41 42 43 50 51 52 53'.split()
        periods = [('2.00', '1401'), ('3.10', '1601'), ('4.00', '2601')]
        for layout, date in periods:
            for uf in states:
                prefix = uf + date + '1234567800019555001000000001100000001'
                weights = '432' + '98765432'*5
                remainder = sum(int(x)*int(w) for x,w in zip(prefix, weights, strict=True)) % 11
                key = prefix + str(0 if remainder < 2 else 11-remainder)
                source = invoice(key).decode().replace('versao="4.00"', f'versao="{layout}"')
                date_xml = f'20{date[:2]}-01-10'
                stamp = (f'<dEmi>{date_xml}</dEmi>' if layout == '2.00'
                         else f'<dhEmi>{date_xml}T12:00:00-03:00</dhEmi>')
                source = source.replace('<ide>', f'<ide><cUF>{uf}</cUF>{stamp}')
                for code, expected in [('100', 'AUTORIZADA'), ('150', 'AUTORIZADA'),
                                       ('101', 'CANCELADA'), ('151', 'CANCELADA'),
                                       ('110', 'DENEGADA'), ('999', 'DESCONHECIDA')]:
                    raw = source.replace('<cStat>100', '<cStat>'+code)
                    with self.subTest(layout=layout, uf=uf, code=code):
                        note = parse_single_nfe(raw.encode())['nfe']
                        self.assertEqual((note['status'], note['cStat']), (expected, code))
                        no_prot = raw.replace('<nProt>123</nProt>', '')
                        self.assertEqual(parse_single_nfe(no_prot.encode())['nfe']['status'], 'DESCONHECIDA')

    def test_no_implicit_credit_or_legal_rate(self):
        for group in ('gCredPresOper', 'gIBSCredPres'):
            parent = 'IBSCBS' if group == 'gCredPresOper' else 'gIBSCBS'
            raw = invoice().decode().replace(f'</{parent}>', f'<{group}><vCredPres>0.10</vCredPres></{group}></{parent}>')
            row = check(parse_single_nfe(raw.encode())['nfe'], 'IBS01')
            self.assertEqual((row['state'], row['calculated']), ('unavailable', None))
        for crt in ('1', '2', '3', '4'):
            raw = xml(CASES[0]).decode().replace('<CRT>1', '<CRT>'+crt).replace('<pCBS>10.0000</pCBS>', '')
            row = check(parse_single_nfe(raw.encode())['nfe'], 'UB67-10')
            self.assertEqual((row['state'], row['calculated']), ('unavailable', None))
