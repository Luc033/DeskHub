"""Project and aggregate only fields declared in the fiscal catalog."""
from app.fiscal.document import FIELDS, amount
from .manager import require
from decimal import localcontext

META={'arquivo','numero','serie','chave','status','dataEmissao','quantidadeItens','diferenca'}
ALIASES={'infNFe/det/'+name:name for name in ('cstCsosn','valorICMS','cstPIS','valorPIS','cstCOFINS','valorCOFINS')}
def values(obj, parts):
    if isinstance(obj,list):
        for entry in obj:
            yield from values(entry,parts)
    elif not parts:
        if obj is not None:
            yield obj.get('#text','Presente') if isinstance(obj,dict) else str(obj)
    elif isinstance(obj,dict):
        yield from values(obj.get(parts[0]),parts[1:])

def numeric(field):
    return ALIASES.get(field,'').startswith('valor') or field=='quantidadeItens' or (field in FIELDS and FIELDS[field][-1][1].startswith('TDec'))

def additive(field):
    tag=field.split('/')[-1]
    return (numeric(field) and tag.startswith('v') and not tag.startswith(('vUn','vAliq'))
            and not any(FIELDS.get('/'.join(field.split('/')[:i]),[[[],None,'1..1']])[-1][2].split('..')[-1]!='1'
                        for i in range(1,len(field.split('/'))+1) if '/'.join(field.split('/')[:i])!='infNFe/det'))

def matches(row,f):
    key=f['key']
    raw=row.get(key)
    op=f['op']
    val=str(f.get('value','')).strip()
    if op=='missing': return raw is None
    if op=='present': return raw is not None
    if raw is None:return False
    def conv(x):
        return amount(x.replace(',','.')) if numeric(key) else x.casefold()
    for part in raw.split(' | '):
        x=conv(part)
        if x is None:continue
        if op=='zero' and numeric(key) and x==0:return True
        if op=='list' and x in [conv(v.strip()) for v in val.split(';')]:return True
        if op=='range':
            lo,hi=conv(val),conv(str(f.get('end','')))
            if lo is not None and hi is not None and lo<=x<=hi:return True
        y=conv(val)
        if y is not None and ((op=='eq' and x==y) or (op=='ne' and x!=y)):return True
    return False

def query(session,cfg,export=False):
    with localcontext() as ctx:
        ctx.prec=64
        return execute(session,cfg,export)

def execute(session,cfg,export):
    require(cfg.get('scope','note') in ('note','item') and cfg.get('logic','AND') in ('AND','OR'))
    require(cfg.get('revision')==session.revision,'O lote mudou. Analise novamente.',409)
    item=cfg.get('scope')=='item'
    groups=cfg.get('groups',[]) if cfg.get('grouped') else []
    metrics=cfg.get('metrics',[]) if cfg.get('grouped') else []
    fields=cfg.get('columns',[])
    filters=cfg.get('filters',[])
    require(len(groups)<=3 and len(filters)<=25 and len(metrics)<=35 and 0<len(fields)<=60)
    require(all(additive(k) and item==k.startswith('infNFe/det/') for k in metrics),'Métrica não aditiva ou de outro escopo.')
    require(len(set(groups+metrics))==len(groups+metrics) and len(set(fields))==len(fields),
            'Selecione campos diferentes para grupos e métricas.')
    require(all(f.get('op') in ('eq','ne','present','missing','list','range','zero') for f in filters))
    wanted=set(groups+metrics+fields+[f['key'] for f in filters])
    require(all(k in META or ((k in FIELDS or k in ALIASES) and (item or not k.startswith('infNFe/det/'))) for k in wanted))
    require(not any(f.get('parameter') and not f.get('value') for f in filters),'Preencha os parâmetros do modelo.')
    page,size=cfg.get('page',0),cfg.get('size',50)
    require(size in (25,50,100,250) and type(page)==int and page>=0)
    results=[]
    grouped={}
    docs=items=hits=0
    grouped_mode=cfg.get('grouped') and cfg.get('detail') is None
    page_only=not export or cfg.get('range')=='page'
    incremental=not grouped_mode and page_only and cfg.get('sort') not in fields
    running={}
    sums=[k for k in fields if additive(k) and item==k.startswith('infNFe/det/')]
    matched=0
    search=cfg.get('search','').casefold()
    if export and cfg.get('range','all')=='all':search=''
    if export:require(cfg.get('range','all') in ('all','searched','page'))
    invalid=set()
    def accumulate(dest,k,v):
        if v is None:return
        x=amount(v)
        if x is None:invalid.add(k)
        else:dest[k]=dest.get(k,0)+x
    for ref in session.notes():
        if ref['status'] not in cfg.get('statuses',['AUTORIZADA']):continue
        doc=session.read(ref)
        docs+=1
        items+=doc['quantidadeItens']
        root=doc['fiscal']
        products=root['infNFe'].get('det',[])
        if not isinstance(products,list):products=[products]
        for i,prod in enumerate(products if item else [None]):
            row={}
            for k in wanted:
                if k=='diferenca':
                    checks=doc['checks']['items'][i] if item else doc['checks']['document']
                    states = {check['state'] for check in checks}
                    row[k] = 'Sim' if 'difference' in states else (
                        'Não' if states == {'match'} else 'Não conferido')
                elif k in ALIASES:
                    row[k]=doc['itens'][i].get(ALIASES[k])
                elif k in META:
                    row[k]=str(ref[k]) if ref.get(k)!=None else None
                else:
                    path=k.split('/')
                    vals=list(values(prod,path[2:]) if item and path[:2]==['infNFe','det'] else values(root,path))
                    row[k]=' | '.join(vals) if vals else None
            if filters and not (any if cfg.get('logic')=='OR' else all)(matches(row,f) for f in filters):continue
            hits+=1
            key=tuple(row[k] for k in groups)
            if cfg.get('detail') is not None and list(key)!=cfg['detail']:continue
            if not grouped_mode and search and not any(search in str(row.get(k) or '').casefold() for k in fields):
                continue
            if grouped_mode:
                g=grouped.setdefault(key,dict(zip(groups,key),count=0,_key=list(key)))
                g['count']+=1
                for k in metrics:
                    accumulate(g,k,row[k])
            else:
                if incremental:
                    keep=page*size<=matched<(page+1)*size
                    matched+=1
                    if not export or keep:
                        for k in sums:accumulate(running,k,row[k])
                    if not keep:continue
                elif export and not page_only:
                    require(len(results)<20000,'Mais de 20.000 registros. Nenhum arquivo gerado. Refine os filtros ou exporte por página.')
                results.append(dict({k:row[k] for k in fields},_id=ref['id'],_item=prod.get('@nItem') if prod else None))
            require(len(results)+len(grouped)<=100000,'Refine os filtros para reduzir o volume de resultados.')
    require(not invalid,'Há valores inválidos em campos de soma. Inspecione os registros individuais sem somar esses campos.')
    if grouped:
        results=list(grouped.values())
        for r in results:
            for k in metrics:r[k]=format(r[k],'f') if k in r else None
    cols=groups+['count']+metrics if cfg.get('grouped') and cfg.get('detail') is None else fields
    if grouped_mode and search:
        results=[r for r in results if any(search in str(r.get(k) or '').casefold() for k in cols)]
    by=cfg.get('sort')
    if by in cols:
        def rank(r):
            x=r.get(by)
            num=amount(str(x)) if numeric(by) or by=='count' else None
            return (num is None,num if num is not None else str(x or '').casefold())
        results.sort(key=rank,reverse=bool(cfg.get('desc')))
    count=matched if incremental else len(results)
    if export and 'visible' in cfg:
        visible=cfg['visible']
        require(isinstance(visible,list) and visible and all(k in cols for k in visible),'Selecione pelo menos uma coluna.')
        cols=[k for k in cols if k in visible]
    totals={k:format(v,'f') for k,v in running.items() if k in cols}
    total_rows=results
    if not incremental and page_only:
        results=results[page*size:(page+1)*size]
        if export:total_rows=results
    for k in ([] if incremental else cols):
        if k=='count':
            totals[k]=str(sum(r[k] for r in total_rows))
        elif additive(k) and item==k.startswith('infNFe/det/') and k not in groups:
            subtotal={}
            for r in total_rows:accumulate(subtotal,k,r.get(k))
            if k in subtotal:totals[k]=format(subtotal[k],'f')
    require(not invalid,'Valor inválido para totalização. Verifique os campos do relatório.')
    if export:
        require(count<=20000 or cfg.get('range')=='page','Exporte por página ou refine os filtros.')
        results=[{k:r.get(k) for k in cols} for r in results]
    pending=session.unresolved()
    report=None
    if export and cfg.get('inconsistencies'):
        report=dict(ilegíveis=[x['arquivo'] for x in session.data['errors']],
                    conflitos=[r['arquivo'] for group in pending.values() for r in group],
                    duplicados=[x['arquivo'] for x in session.data['duplicates']])

    return dict(rows=results,inconsistencies=report,totals=totals,summary=session.data['metadata'] if export else None,columns=cols,count=count,documents=docs,items=items,filtered=hits,
                issues=dict(errors=len(session.data['errors']), conflicts=len(pending),isolated=sum(map(len,pending.values()))))
