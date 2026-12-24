"""Lossless, namespaced projection of the fiscal groups (including repetitions)."""
from datetime import date, datetime
from decimal import Decimal, localcontext, ROUND_HALF_UP
from pathlib import Path
import json
import re

FIELDS = json.loads(Path(__file__).with_name("fields.json").read_text("utf8"))
NS = "http://www.portalfiscal.inf.br/nfe"
NUMBER = re.compile(r"-?[0-9]{1,18}(?:\.[0-9]{1,10})?")

def valid_key(key):
    # NT Conjunta 2025.001, CNPJ alfanumérico, cálculo do DV da chave.
    if not key or not re.fullmatch(r"[0-9]{6}[A-Z0-9]{12}[0-9]{26}",key):
        return False
    if key[20:22] not in ("55","65") or not 1 <= int(key[4:6]) <= 12:
        return False
    weight_sum=sum((ord(ch)-48)*(2+i%8) for i,ch in enumerate(reversed(key[:-1])))
    dv=11-weight_sum%11
    return int(key[-1])==(0 if dv>=10 else dv)

def amount(value):
    if isinstance(value, str) and NUMBER.fullmatch(value):
        return Decimal(value)
    return None

def name(e):
    return e.tag.split('}')[-1]

def child(node, path):
    if node is None:
        return None
    for part in path.split('/'):
        ns = node.tag[:-len(name(node))]
        node = node.find(ns + part)
        if node is None:
            return None
    return node

def value(node, path):
    elem = child(node,path)
    return (elem.text or '').strip() if elem is not None else None

def project(node):
    data = {'@'+k:v for k,v in node.attrib.items()}
    for el in node:
        if el.tag[:-len(name(el))] != node.tag[:-len(name(node))]:
            continue
        k = name(el)
        content = project(el) if len(el) or el.attrib else (el.text or '').strip()
        if el.attrib and not len(el) and (el.text or '').strip():
            content['#text']=el.text.strip()
        if k in data:
            if not isinstance(data[k],list):
                data[k] = [data[k]]
            data[k].append(content)
        else:
            data[k] = content
    return data

def check(label, actual, expected):
    x = amount(actual)
    gap = None if x is None or expected is None else x-expected
    return dict(label=label, actual=actual, calculated=None if expected is None else format(expected,'f'),
                difference=None if gap is None else format(gap,'f'),
                state="unavailable" if gap is None else "match" if gap==0 else "difference")

def total(values):
    ns = [amount(v) for v in values]
    return sum(ns) if ns and None not in ns else None

def proportional(base, rate):
    x, y = amount(base), amount(rate)
    if x is not None and y is not None:
        return x*y/100

def comparison(label, actual, expected, rule, *, cents=False, tolerance=False, reason=None):
    if cents and expected is not None:
        expected = expected.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    row = check(label, actual, None if reason else expected)
    row['reference'] = rule
    if reason:
        row['reason'] = reason
    if tolerance:
        row['tolerance'] = '0.01'
        if row['difference'] is not None and abs(Decimal(row['difference'])) <= Decimal('0.01'):
            row['state'] = 'match'
    return row


MOC = 'MOC 7.0 · '
RTC = 'NT 2025.002 v1.62 · '
OUTSIDE = 'Fora do perfil de conferência aritmética'


def rtc_check(code, tag, actual, expected):
    return comparison(code+' · '+tag, actual, expected, RTC+code, tolerance=True)


def tax_checks(tax, government=None, *, model=None, normal=False):
    rows = []
    for family, prefix in (('ICMS','ICM'), ('PIS','PIS'), ('COFINS','COF'), ('IPI','IPI')):
        groups = tax.get(family) or {}
        for name, group in groups.items():
            if not isinstance(group, dict):
                continue
            tag = 'v'+family
            if name == 'ICMS51':
                valid = model == '55' and group.get('CST') == '51' and len(groups) == 1
                reason = None if valid else OUTSIDE
                op, diff = amount(group.get('vICMSOp')), amount(group.get('vICMSDif'))
                if 'vICMSOp' in group:
                    rows.append(comparison('ICM01 · ICMS da operação', group['vICMSOp'],
                        proportional(group.get('vBC'), group.get('pICMS')), MOC+'N16a-10',
                        cents=True, tolerance=True, reason=reason))
                if 'vICMSDif' in group:
                    rows.append(comparison('ICM02 · Diferimento', group['vICMSDif'],
                        proportional(group.get('vICMSOp'),group.get('pDif')), MOC+'N16c-10',
                        cents=True, tolerance=True, reason=reason))
                if 'vICMS' in group or 'vICMSDif' in group:
                    rows.append(comparison('ICM03 · ICMS após diferimento', group.get('vICMS'),
                        op-diff if None not in (op,diff) else None, MOC+'N17-10', reason=reason))
                continue
            if tag not in group:
                continue
            if family == 'ICMS':
                cst = group.get('CST')
                valid = (normal and model in ('55','65') and len(groups)==1
                         and cst in ('00','10','20','70') and name=='ICMS'+cst)
                rows.append(comparison('ICM01 · Base × alíquota de ICMS',group[tag],
                    proportional(group.get('vBC'),group.get('pICMS')), MOC+'N17-20',
                    cents=True, tolerance=True, reason=None if valid else OUTSIDE))
                continue
            # Arithmetic identity for the explicit ad valorem branch only.
            valid = (len(groups)==1 and not any(k in group for k in ('qBCProd','vAliqProd','qUnid','vUnid'))
                     and ((family in ('PIS','COFINS') and name==family+'Aliq' and group.get('CST') in ('01','02'))
                          or (name=='IPITrib' and group.get('CST') in ('00','49','50','99'))))
            rows.append(comparison(prefix+'01 · Base × alíquota de '+family,group[tag],
                proportional(group.get('vBC'),group.get('p'+family)), MOC+name+' · aritmética',
                cents=True, reason=None if valid else OUTSIDE))
    if government is not None and not isinstance(government, dict):
        government = {}
    regular=(tax.get('IBSCBS') or {}).get('gIBSCBS') or {}
    for key,rule in [('IBSUF','UB35-10'),('IBSMun','UB54-10'),('CBS','UB67-10')]:
        section=regular.get('g'+key) or {}
        if not isinstance(section,dict) or any(
                field in section and not isinstance(section[field],dict)
                for field in ('gRed','gDif','gDevTrib')):
            rows.append(rtc_check(rule,key,None,None))
            continue
        red=section.get('gRed')
        if red:
            rate=amount(section.get('p'+key))
            discount=proportional(section.get('p'+key),red.get('pRedAliq'))
            factor=amount(government.get('pRedutor')) if government is not None else Decimal(0)
            net=None if discount is None or factor is None else (rate-discount)*(1-factor/100)
            rows.append(comparison('RED01-'+key+' · Alíquota efetiva',red.get('pAliqEfet'),
                              net.quantize(Decimal('0.0001'),rounding=ROUND_HALF_UP) if net is not None else None,
                              RTC+{'IBSUF':'UB28-10','IBSMun':'UB47-10','CBS':'UB66-10'}[key]))
        if not section:
            continue
        applied=red.get('pAliqEfet') if red is not None else section.get('p'+key)
        if red is not None and (not red or rows[-1]['state'] == 'unavailable'):
            applied = None
        base=proportional(regular.get('vBC'),applied)
        diff=amount(section['gDif'].get('vDif')) if 'gDif' in section else Decimal(0)
        refund=amount(section['gDevTrib'].get('vDevTrib')) if 'gDevTrib' in section else Decimal(0)
        if 'gDif' in section:
            code={'IBSUF':'UB23-10','IBSMun':'UB42-10','CBS':'UB61-10'}[key]
            rate=amount(section['gDif'].get('pDif'))
            rows.append(rtc_check(code,'Diferimento '+key,section['gDif'].get('vDif'),
                                   None if None in (base,rate) else base*rate/100))
        if 'v'+key in section or 'vBC' in regular:
            # UB35/54/67 use reduced bases. UB23/42/61 above use original vBC.
            reduction_key = 'vRedBCCBS' if key == 'CBS' else 'vRedBCIBS'
            reduction = (regular.get('gRedBC') or {}).get(reduction_key, '0')
            original = amount(regular.get('vBC'))
            deducted = amount(reduction)
            applied_rate = amount(applied)
            calculated = None
            if None not in (original,deducted,applied_rate,diff,refund):
                calculated = (original-deducted)*applied_rate/100-diff-refund
            rows.append(rtc_check(rule,key,section.get('v'+key),calculated))
    return rows

def reconcile(info):
    with localcontext() as ctx:
        ctx.prec = 64
        return reconcile_decimal(info)

def rtc_context(info, prod, regular):
    ide = info.get('ide', {})
    if info.get('@versao') != '4.00' or ide.get('mod') not in ('55','65'):
        return OUTSIDE
    try:
        issued = datetime.fromisoformat(ide.get('dhEmi',''))
    except (ValueError, TypeError):
        return 'Data de emissão ausente ou inválida'
    if issued.tzinfo is None or issued.year < 2026:
        return 'Data fora do perfil RTC'
    # Conservative common cut-off for the 1.60 layout (including gRedBC).
    capital = prod.get('indBemMovelUsado') in ('2','3')
    if 'gRedBC' in regular or capital:
        if issued.date() < date(2026,12,14) or ide.get('mod') != '55' or not capital:
            return 'Redução de base fora do perfil comprovado'
        red = regular.get('gRedBC')
        base = amount(regular.get('vBC'))
        if not isinstance(red,dict) or base is None or not {'vRedBCIBS','vRedBCCBS'}.intersection(red):
            return 'Redução de base incompleta'
        for k in ('vRedBCIBS','vRedBCCBS'):
            value = amount(red.get(k,'0'))
            if value is None or not 0 <= value <= base:
                return 'Redução de base inválida'
    return None


def reconcile_decimal(info):
    items = info.get('det',[])
    if not isinstance(items,list):
        items = [items]
    ide = info.get('ide',{})
    model = ide.get('mod')
    layout = info.get('@versao')
    supported = layout in ('2.00','3.10','4.00') and model in ('55','65')
    normal = supported and ide.get('finNFe')=='1'
    rows, eligible = [], []
    known = bool(items)
    for entry in items:
        prod = entry.get('prod') or {}
        q,u = amount(prod.get('qCom')),amount(prod.get('vUnCom'))
        tax = entry.get('imposto') or {}
        ibs = (tax.get('IBSCBS') or {}).get('gIBSCBS') or {}
        reason = rtc_context(info,prod,ibs) if 'IBSCBS' in tax or 'IS' in tax else None
        if prod.get('indTot') == '1':
            if tax.get('ICMS') or (not reason and (tax.get('IBSCBS') or tax.get('IS'))):
                eligible.append(prod.get('vProd'))
            elif not tax.get('ISSQN') or 'IBSCBS' in tax or 'IS' in tax:
                known = False
        elif prod.get('indTot') != '0':
            known = False
        checks = [comparison('COM01 · Quantidade × preço unitário',prod.get('vProd'),
                    q*u if None not in (q,u) else None, MOC+'I11-10', cents=True, tolerance=True,
                    reason=None if normal else 'Exige finalidade normal e modelo 55 ou 65')]
        if ibs:
            credit = 'gCredPresOper' in tax['IBSCBS'] or 'gIBSCredPres' in ibs
            checks.append(comparison('IBS01 · Estadual + municipal',ibs.get('vIBS'),
                total([(ibs.get('gIBSUF') or {}).get('vIBSUF'),(ibs.get('gIBSMun') or {}).get('vIBSMun')]),
                RTC+'UB54a-10', reason=reason or ('Dedução depende da classificação do crédito' if credit else None)))
        for row in tax_checks(tax,ide.get('gCompraGov'),model=model,normal=normal):
            if reason and row['reference'].startswith(RTC):
                row.update(state='unavailable', calculated=None, difference=None, reason=reason)
            checks.append(row)
        if not supported:
            for row in checks:
                row.update(state='unavailable', calculated=None, difference=None, reason=OUTSIDE)
        rows.append(checks)
    declared = (info.get('total') or {}).get('ICMSTot') or {}
    products = [x.get('prod') or {} for x in items]
    document=[]
    for key, code in [('vDesc','W10'),('vFrete','W08'),('vSeg','W09'),('vOutro','W15')]:
        if key in declared and any(key in p for p in products):
            document.append(comparison('SUM-'+key+' · Soma dos itens',declared[key],
                                  total(p.get(key,'0') for p in products), MOC+code+'-10'))
    groups = [g for x in items for g in ((x.get('imposto') or {}).get('ICMS') or {}).values()
              if isinstance(g,dict)]
    for key,code in [('vICMS','W04'),('vICMSDeson','W04a'),('vFCP','W04b'),
                     ('vFCPST','W06a'),('vFCPSTRet','W06b'),('vICMSST','W06')]:
        tag='vST' if key=='vICMSST' else key
        if tag not in declared:
            continue
        parts=[g[key] for g in groups if key in g and not
               (key=='vICMS' and g.get('CST') in ('40','41','50'))]
        restricted = (code in ('W06a','W06b') and model!='55') or (
            key=='vICMS' and any(key in g and not (g.get('CST') or g.get('CSOSN')) for g in groups))
        document.append(comparison('SUM-'+tag+' · Soma dos itens',declared[tag],total(parts),
                                   MOC+code+'-10', reason=OUTSIDE if restricted else None))
    document.append(comparison('COM02 · Produtos incluídos no total',declared.get('vProd'),
                               total(eligible) if known else None, 'W07-10 · soma por indTot'))
    if not supported:
        for row in document:
            row.update(state='unavailable', calculated=None, difference=None, reason=OUTSIDE)
    return dict(items=rows, document=document)

def inventory(root):
    nfe = child(root,'NFe') if name(root)=='nfeProc' else root
    data = project(nfe)
    data.pop("Signature",None)
    protocol = child(root,'protNFe')
    if protocol is not None:
        data['protNFe'] = project(protocol)
    return data


def summary(info):
    items = info.get("det",[])
    products = [i.get("prod",{}) for i in (items if isinstance(items,list) else [items])]
    gross = total(p.get("vProd") for p in products)
    discount = total(p.get("vDesc","0") for p in products)
    net = gross-discount if gross is not None and discount is not None else None
    if not any("vDesc" in p for p in products):
        discount = None
    return [len(products),*(format(x,"f") if x is not None else None for x in (gross,discount,net))]
