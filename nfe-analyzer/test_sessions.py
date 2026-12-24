from app.sessions.manager import prepare, shutdown
from app.sessions.routes import operation
from test_fiscal import invoice
from io import BytesIO
from zipfile import ZipFile
from fastapi import HTTPException
import unittest

def batch(*files):
    handle=BytesIO()
    with ZipFile(handle,'w') as z:
        for i,file in enumerate(files):
            z.writestr(str(i)+'.xml',file)
    return prepare('tester',handle,dict(maxXmlFiles=2000,maxUncompressedBytes=250*1024**2,maxSingleXmlBytes=10*1024**2))

def act(s,a,**kw):
    return operation(a,dict(id=s['id'],revision=s['revision'],**kw),'tester')

class Sessions(unittest.TestCase):
    def tearDown(self):
        shutdown()
    def test_exact_row_limits(self):
        from app.sessions.query import execute
        class Lot:
            revision=1
            data=dict(metadata={},errors=[])
            def unresolved(self):return {}
            def notes(self):
                for i in range(self.n):
                    yield dict(id=i,numero=str(i),status='AUTORIZADA')
            def read(self,ref):return dict(quantidadeItens=1,fiscal={'infNFe':{}})
        lot=Lot()
        cfg=dict(revision=1,columns=['numero'],size=25)
        lot.n=20000
        out=execute(lot,dict(cfg,search='absent'),True)
        self.assertEqual((len(out['rows']),out['rows'][-1]['numero']),(20000,'19999'))
        lot.n+=1
        with self.assertRaises(HTTPException) as error:
            execute(lot,cfg,True)
        self.assertIn('20.000',error.exception.detail)
        self.assertEqual(execute(lot,dict(cfg,range='searched',search='absent'),True)['count'],0)
        lot.n=100000
        ordered=dict(cfg,sort='numero')
        self.assertEqual(execute(lot,ordered,False)['count'],lot.n)
        lot.n+=1
        with self.assertRaises(HTTPException) as error:
            execute(lot,ordered,False)
        self.assertIn('Refine',error.exception.detail)
        for export in (True,False):
            last=execute(lot,dict(cfg,page=4000,range='page'),export)
            self.assertEqual((last['count'],len(last['rows']),last['rows'][0]['numero']),(100001,1,'100000'))

    def test_conflict_and_errors(self):
        a=batch(invoice())
        s=batch(invoice(),invoice(),invoice(price='20.00'),b'')
        self.assertFalse(s['active'])
        self.assertEqual(len(s['duplicates']),1)
        self.assertEqual(len(s['errors']),1)
        self.assertTrue(act(a,'status')['active'])
        act(s,'confirm')
        with self.assertRaises(HTTPException):act(a,'status')
        self.assertFalse(act(s,'status')['documents'])
        rejected=s['conflicts']['0'][0]['id']
        s=act(s,'resolve',group='0',ref=s['conflicts']['0'][1]['id'])
        with self.assertRaises(HTTPException) as stale:
            act(s,'document',ref=rejected)
        self.assertEqual(stale.exception.status_code,404)
        with self.assertRaises(HTTPException):act(s,'export',columns=['numero'])
        report=act(s,'export',columns=['infNFe/total/ICMSTot/vNF'],confirmed=True)
        self.assertEqual(report['issues']['errors'],1)
        self.assertEqual(report['summary']['nfesUnicas'],1)
        self.assertEqual(report['summary']['status']['AUTORIZADA'],1)
        self.assertIn('20.00',report['rows'][0].values())
    def test_staged_and_expiration(self):
        from app.sessions import manager
        from pathlib import Path
        from unittest.mock import patch
        old=batch(invoice())
        handle=BytesIO()
        with ZipFile(handle,'w') as z:
            z.writestr('next.xml',invoice(price='4.00'))
        limits=dict(maxXmlFiles=2,maxUncompressedBytes=50000,maxSingleXmlBytes=40000)
        next_session=prepare('tester',handle,limits,staged=True)
        self.assertFalse(next_session['active'])
        with manager.access('tester',old['id']) as live:
            with self.assertRaises(HTTPException) as err:act(next_session,'confirm')
            self.assertEqual(err.exception.status_code,409)
            self.assertTrue(Path(live.root.name).exists())
        self.assertTrue(act(old,'status')['active'])
        active=act(next_session,'confirm')
        self.assertFalse(Path(live.root.name).exists())
        with manager.access('tester',active['id']) as live:
            with patch.object(manager,'monotonic',return_value=live.last+1801):
                manager.sweep()
                self.assertTrue(Path(live.root.name).exists())
        with patch.object(manager,'monotonic',return_value=live.last+1801):
            manager.sweep()
            self.assertFalse(Path(live.root.name).exists())
            with self.assertRaises(HTTPException):act(active,'status')

    def test_two_items_payments_and_equal_notes(self):
        from tools.benchmark_complex import complex_xml
        from app.nfe_parser import parse_single_nfe
        from itertools import permutations
        a,b=(complex_xml(i,2) for i in (1,2))
        one=parse_single_nfe(a)['nfe']
        self.assertEqual(len(one['itens']),2)
        self.assertEqual(len(one['fiscal']['infNFe']['pag']['detPag']),2)
        self.assertEqual(one['vDesc'],'0.00')
        self.assertIsNone(one['vNFTot'])
        self.assertEqual([(r['valorIBSUF'],r['valorIBSMunicipio'],r['valorIBS']) for r in one['itens']],[('0.20','0.05','0.25')]*2)
        amount='infNFe/det/prod/vProd'
        tax='infNFe/det/cstCsosn'
        code='infNFe/det/prod/CFOP'
        total='infNFe/total/ICMSTot/vNF'
        for pair in ((a,b),(b,a)):
            s=batch(*pair)
            self.assertEqual(len(s['documents']),2)
            ref=next(d for d in s['documents'] if d['numero']=='1')
            saved=act(s,'document',ref=ref['id'])
            self.assertEqual(saved['fiscal'],one['fiscal'])
            self.assertEqual(saved['checks'],one['checks'])
            self.assertEqual(act(s,'query',columns=[total])['totals'][total],'5.00')
            options=dict(scope='item',columns=['numero',tax,amount,total])
            detail=act(s,'query',filters=[dict(key=tax,op='eq',value='00')],**options)
            self.assertEqual(detail['count'],2)
            self.assertEqual(detail['totals'],{amount:'2.50'})
            for dims in permutations([tax,code,'status']):
                grouped=dict(**options,grouped=True,groups=list(dims),metrics=[amount])
                g=act(s,'query',**grouped)
                self.assertEqual(g['count'],2)
                self.assertEqual(g['totals'],dict(count='4',**{amount:'5.00'}))
                for row in g['rows']:
                    detail=act(s,'query',detail=[row[k] for k in dims],**grouped)
                    self.assertEqual(detail['count'],2)
                    self.assertEqual(detail['totals'][amount],row[amount])
            for k in [code,'infNFe/det/prod/vUnCom','infNFe/det/imposto/ICMS/ICMS00/pICMS']:
                with self.assertRaises(HTTPException):
                    act(s,'query',grouped=True,metrics=[k],**options)

    def test_async_stage(self):
        from app.sessions import imports
        from threading import Event
        from unittest.mock import patch
        from time import monotonic,sleep
        a=batch(invoice())
        handle=BytesIO()
        with ZipFile(handle,'w') as z:z.writestr('test.xml',invoice())
        limits=dict(maxXmlFiles=2,maxUncompressedBytes=10000,maxSingleXmlBytes=10000)
        gate=Event()
        def slow(*args,**kwargs):
            gate.wait(5)
            return prepare(*args,**kwargs)
        with patch.object(imports,'prepare',slow):
            try:
                ticket=imports.submit('tester',handle,limits)['ticket']
                self.assertEqual(imports.progress('tester',ticket),{'ticket':ticket})
                with self.assertRaises(HTTPException) as exc:imports.progress('other',ticket)
                self.assertEqual(exc.exception.status_code,410)
                with self.assertRaises(HTTPException) as exc:imports.submit('tester',handle,limits)
                self.assertEqual(exc.exception.status_code,409)
            finally:
                gate.set()
            end=monotonic()+5
            while monotonic()<end:
                result=imports.progress('tester',ticket)
                if 'ticket' not in result:break
                sleep(.01)
            self.assertFalse(result['active'])
            self.assertTrue(act(a,'status')['active'])
            self.assertTrue(act(result,'confirm')['active'])

    def test_owner_and_group(self):
        s=batch(invoice())
        with self.assertRaises(HTTPException):operation('status',s,'other')
        k='infNFe/det/prod/vProd'
        g=act(s,'query',scope='item',grouped=True,metrics=[k],columns=['numero'])
        self.assertEqual(g['rows'][0][k],'1.25')
        with self.assertRaises(HTTPException):
            act(s,'query',scope='item',grouped=True,metrics=['infNFe/total/ICMSTot/vNF'],columns=['numero'])
    def test_projection_pagination_and_totals(self):
        item=invoice().split(b'<det nItem')[1].split(b'</det>')[0]
        xml=invoice().replace(b'</det>', b'</det>'+b''.join(
            b'<det nItem'+item.replace(b'="1"',b'="'+str(i).encode()+b'"')+b'</det>' for i in range(2,27)))
        s=batch(xml)
        k='infNFe/det/prod/vProd'
        opts=dict(scope='item',columns=['numero',k],size=25,page=1)
        result=act(s,'query',**opts)
        self.assertEqual(result['count'],26)
        group='infNFe/det'
        self.assertEqual(act(s,'query',columns=[group])['rows'][0][group],' | '.join(['Presente']*26))
        self.assertEqual(result['rows'][0]['_item'],'26')
        self.assertEqual(result['totals'][k],'32.50')
        report=act(s,'export',visible=[k],range='page',**opts)
        self.assertEqual(report['rows'],[{k:'1.25'}])
        self.assertEqual(report['totals'][k],'1.25')
        self.assertEqual(act(s,'query',columns=['numero'])['count'],1)

    def test_expiry_and_invalid_replacement(self):
        from app.sessions import manager
        a=batch(invoice())
        with self.assertRaises(HTTPException):batch(b'')
        self.assertEqual(act(a,'status')['id'],a['id'])
        with manager.access('tester',a['id']) as live:
            live.last-=1801
            manager.sweep()
            self.assertIn(a['id'],manager.sessions)
        manager.sweep()
        with self.assertRaises(HTTPException):act(a,'status')

    def test_storage_failure_preserves_previous(self):
        from unittest.mock import patch
        from app.nfe_parser import BatchInspectionError
        from app.sessions import manager
        s=batch(invoice())
        for limit in ('MAX_STORAGE','MAX_SESSION'):
            with patch.object(manager,limit,1):
                with self.assertRaises(BatchInspectionError):batch(invoice())
            self.assertEqual(list(manager.sessions),[s['id']])
            self.assertEqual(act(s,'query',columns=['numero'])['count'],1)

    def test_status_profile(self):
        for code,expected in [('100','AUTORIZADA'),('150','AUTORIZADA'),('101','CANCELADA'),
                              ('151','CANCELADA'),('110','DENEGADA'),('999','DESCONHECIDA')]:
            xml=invoice().replace(b'<cStat>100',b'<cStat>'+code.encode())
            s=batch(xml)
            self.assertEqual(s['metadata']['status'][expected],1)
            mismatch=xml.replace(b'<tpAmb>2',b'<tpAmb>1',1)
            self.assertEqual(batch(mismatch)['documents'][0]['status'],'DESCONHECIDA')
        for layout in ('2.00','3.10','4.00'):
            sample=invoice().replace(b'versao="4.00"',('versao="'+layout+'"').encode())
            self.assertEqual(batch(sample)['documents'][0]['status'],'AUTORIZADA')
        standalone=invoice().split(b'<protNFe>')[0]+b'</nfeProc>'
        self.assertEqual(batch(standalone)['documents'][0]['status'],'PENDENTE')
        rejected=invoice().replace(b'<cStat>100',b'<xMotivo>Rejeicao</xMotivo><cStat>999')
        self.assertEqual(batch(rejected)['documents'][0]['status'],'REJEITADA')

    def test_events_both_orders(self):
        from test_fiscal import KEY
        from app.fiscal.document import valid_key
        self.assertTrue(valid_key(KEY))
        self.assertFalse(valid_key(KEY[:-1]+'0'))
        request=f'<tpAmb>2</tpAmb><chNFe>{KEY}</chNFe><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento>'
        event=f'<evento><infEvento>{request}</infEvento></evento>'
        for status,expected in [('135','CANCELADA'),('155','CANCELADA'),('136','AUTORIZADA'),('573','AUTORIZADA')]:
            xml=f'<procEventoNFe>{event}<retEvento><infEvento>{request}<nProt>1</nProt><cStat>{status}</cStat></infEvento></retEvento></procEventoNFe>'.encode()
            for pair in [(xml,invoice()),(invoice(),xml)]:
                self.assertEqual(batch(*pair)['documents'][0]['status'],expected)
        self.assertEqual(batch(invoice(),event.encode())['documents'][0]['status'],'AUTORIZADA')
