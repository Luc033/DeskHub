from app.fiscal.document import amount, child, value, total as exact_sum
import re
from decimal import Decimal, InvalidOperation


# ============================================================
# UTILITÁRIOS XML
# ============================================================

def local_name(tag):
    if "}" in tag:
        return tag.split("}", 1)[1]
    return tag


def find_first(root, tag_name):
    if root is None:
        return None

    for element in root.iter():
        if local_name(element.tag) == tag_name:
            return element

    return None


def find_all(root, tag_name):
    if root is None:
        return []

    return [
        element
        for element in root.iter()
        if local_name(element.tag) == tag_name
    ]


def get_text(root, tag_name, default=None):
    element = find_first(root, tag_name)

    if element is None or element.text is None:
        return default

    value = element.text.strip()
    return value if value else default


def get_money(root, tag_name):
    return get_text(root, tag_name)


def get_percent(root, tag_name):
    return get_text(root, tag_name)


def find_tax_child(root, prefixes):
    """
    Localiza o nó tributário direto correto dentro de um grupo de imposto.

    Isso evita usar simplesmente o primeiro filho do grupo. No IPI, por
    exemplo, campos como cEnq podem aparecer antes de IPITrib/IPINT e não
    representam o grupo com base, alíquota e valor do imposto.
    """
    if root is None:
        return None

    for child in list(root):
        name = local_name(child.tag)
        if any(name.startswith(prefix) for prefix in prefixes):
            return child

    return root


def sum_item_field(items, field):
    values = [item[field] for item in items if item.get(field) is not None]
    n = exact_sum(values)
    return format(n, "f") if n is not None else None


def format_address(address):
    if not address:
        return None

    parts = []

    street = address.get("logradouro")
    number = address.get("numero") or "S/N"

    if street:
        parts.append(f"{street}, {number}")

    complement = address.get("complemento")
    if complement:
        parts.append(complement)

    district = address.get("bairro")
    if district:
        parts.append(district)

    city = address.get("municipio")
    uf = address.get("uf")

    if city and uf:
        parts.append(f"{city} - {uf}")
    elif city:
        parts.append(city)
    elif uf:
        parts.append(uf)

    cep = address.get("cep")
    if cep:
        digits = "".join(char for char in cep if char.isdigit())
        if len(digits) == 8:
            cep = f"{digits[:5]}-{digits[5:]}"
        parts.append(f"CEP: {cep}")

    return " | ".join(parts) if parts else None


# ============================================================
# STATUS / CHAVE
# ============================================================

def extract_status(root):
    inf_prot = child(root, "protNFe/infProt")

    if inf_prot is None:
        return {
            "status": "PENDENTE",
            "cStat": "",
            "motivoStatus": "Nenhum protocolo de autorização encontrado.",
            "numeroProtocolo": None,
            "dataRecebimento": None,
        }

    c_stat = get_text(inf_prot, "cStat", "")
    motivo = get_text(inf_prot, "xMotivo", "")

    if c_stat in {"100", "150"}:
        status = "AUTORIZADA"
    elif c_stat in {"101", "151"}:
        status = "CANCELADA"
    elif c_stat in {"110", "205", "301", "302", "303"}:
        status = "DENEGADA"
    elif motivo.casefold().startswith("rejei") and c_stat.isdigit():
        status = "REJEITADA"
    else:
        status = "DESCONHECIDA"

    return {
        "status": status,
        "cStat": c_stat,
        "motivoStatus": motivo,
        "numeroProtocolo": get_text(inf_prot, "nProt"),
        "dataRecebimento": get_text(inf_prot, "dhRecbto"),
    }


def extract_nfe_key(inf_nfe):
    if inf_nfe is None:
        return None

    raw_id = inf_nfe.attrib.get("Id")

    if not raw_id:
        return None

    key = raw_id.replace("NFe", "").strip()

    if re.fullmatch(r"[0-9]{6}[A-Z0-9]{12}[0-9]{26}", key):
        return key

    return None


# ============================================================
# PARTES
# ============================================================

def extract_address(node):
    if node is None:
        return {
            "logradouro": None,
            "numero": None,
            "complemento": None,
            "bairro": None,
            "codigoMunicipio": None,
            "municipio": None,
            "uf": None,
            "cep": None,
            "codigoPais": None,
            "pais": None,
            "fone": None,
        }

    return {
        "logradouro": get_text(node, "xLgr"),
        "numero": get_text(node, "nro"),
        "complemento": get_text(node, "xCpl"),
        "bairro": get_text(node, "xBairro"),
        "codigoMunicipio": get_text(node, "cMun"),
        "municipio": get_text(node, "xMun"),
        "uf": get_text(node, "UF"),
        "cep": get_text(node, "CEP"),
        "codigoPais": get_text(node, "cPais"),
        "pais": get_text(node, "xPais"),
        "fone": get_text(node, "fone"),
    }


def extract_party(node, address_tag):
    if node is None:
        address = extract_address(None)
        return {
            "nome": None,
            "fantasia": None,
            "documento": None,
            "ie": None,
            "iest": None,
            "im": None,
            "suframa": None,
            "email": None,
            "indIEDest": None,
            "endereco": address,
            "enderecoFormatado": None,
            "uf": None,
            "municipio": None,
            "codigoMunicipio": None,
            "cep": None,
        }

    endereco_node = find_first(node, address_tag)
    address = extract_address(endereco_node)

    documento = get_text(node, "CNPJ") or get_text(node, "CPF")

    return {
        "nome": get_text(node, "xNome"),
        "fantasia": get_text(node, "xFant"),
        "documento": documento,
        "ie": get_text(node, "IE"),
        "iest": get_text(node, "IEST"),
        "im": get_text(node, "IM"),
        "suframa": get_text(node, "ISUF"),
        "email": get_text(node, "email"),
        "indIEDest": get_text(node, "indIEDest"),
        "endereco": address,
        "enderecoFormatado": format_address(address),
        "uf": address.get("uf"),
        "municipio": address.get("municipio"),
        "codigoMunicipio": address.get("codigoMunicipio"),
        "cep": address.get("cep"),
    }


# ============================================================
# ITEM DA NF-e
# ============================================================

def normalize_item(det):
    # Index each group once, only for the lifetime of this item. Keep
    # the first direct value and leave repeated children in the fiscal tree.
    namespace = det.tag.removesuffix('det')
    def index(node, text=False):
        values = {}
        if node is not None:
            for el in node:
                prefix, _, tag = el.tag.rpartition('}')
                if (prefix + '}' if prefix else '') == namespace:
                    values.setdefault(tag, ((el.text or '').strip() or None) if text else el)
        return values

    def tax(group, prefixes):
        container = taxes.get(group)
        if container is None:
            return {}
        return index(next((el for el in container if el.tag.startswith(prefixes)), container), True)

    detail = index(det)
    prod = index(detail.get('prod'), True)
    taxes = index(detail.get('imposto'))
    icms = tax('ICMS', (namespace+'ICMS',))
    pis = tax('PIS', (namespace+'PIS',))
    cofins = tax('COFINS', (namespace+'COFINS',))
    ipi_container = index(taxes.get('IPI'), True)
    ipi = tax('IPI', (namespace+'IPITrib',namespace+'IPINT'))
    issqn = index(taxes.get('ISSQN'), True)
    ii = index(taxes.get('II'), True)
    difal = index(taxes.get('ICMSUFDest'), True)
    regular = child(taxes.get('IBSCBS'),"gIBSCBS")
    ibscbs = index(taxes.get('IBSCBS'), True)

    cst = icms.get("CST")
    csosn = icms.get("CSOSN")

    # --------------------------------------------------------
    # IDENTIFICAÇÃO / PRODUTO
    # --------------------------------------------------------

    item = {
        "item": det.attrib.get("nItem"),
        "codigoProduto": prod.get("cProd"),
        "descricaoProduto": prod.get("xProd"),
        "ean": prod.get("cEAN"),
        "ncm": prod.get("NCM"),
        "nve": prod.get("NVE"),
        "cest": prod.get("CEST"),
        "indEscala": prod.get("indEscala"),
        "cnpjFab": prod.get("CNPJFab"),
        "cBenef": prod.get("cBenef"),
        "cfop": prod.get("CFOP"),

        "pedido": prod.get("xPed"),
        "itemPedido": prod.get("nItemPed"),

        "unidade": prod.get("uCom"),
        "quantidade": prod.get("qCom"),
        "valorUnitario": prod.get("vUnCom"),
        "valorProduto": prod.get("vProd"),

        "eanTributavel": prod.get("cEANTrib"),
        "unidadeTributavel": prod.get("uTrib"),
        "quantidadeTributavel": prod.get("qTrib"),
        "valorUnitarioTributavel": prod.get("vUnTrib"),

        "valorFrete": prod.get("vFrete"),
        "valorSeguro": prod.get("vSeg"),
        "valorDesconto": prod.get("vDesc"),
        "valorOutro": prod.get("vOutro"),
        "compoeTotal": prod.get("indTot"),

        # ----------------------------------------------------
        # ICMS PRÓPRIO
        # ----------------------------------------------------
        "origemMercadoria": icms.get("orig"),
        "cst": cst,
        "csosn": csosn,
        "cstCsosn": cst or csosn,

        "modalidadeBC": icms.get("modBC"),
        "baseICMS": icms.get("vBC"),
        "percentualReducaoBC": icms.get("pRedBC"),
        "aliquotaICMS": icms.get("pICMS"),
        "valorICMS": icms.get("vICMS"),

        "valorICMSOperacao": icms.get("vICMSOp"),
        "percentualDiferimento": icms.get("pDif"),
        "valorICMSDiferido": icms.get("vICMSDif"),

        "valorICMSDesonerado": icms.get("vICMSDeson"),
        "motivoDesoneracao": icms.get("motDesICMS"),

        # ----------------------------------------------------
        # ICMS ST DA OPERAÇÃO
        # ----------------------------------------------------
        "modalidadeBCST": icms.get("modBCST"),
        "percentualMVA": icms.get("pMVAST"),
        "percentualReducaoBCST": icms.get("pRedBCST"),
        "baseICMSST": icms.get("vBCST"),
        "aliquotaICMSST": icms.get("pICMSST"),
        "valorICMSST": icms.get("vICMSST"),

        # ----------------------------------------------------
        # ICMS ST RETIDO ANTERIORMENTE
        # ----------------------------------------------------
        "baseICMSSTRetido": icms.get("vBCSTRet"),
        "aliquotaICMSSTRetido": icms.get("pST"),
        "valorICMSSubstituto": icms.get("vICMSSubstituto"),
        "valorICMSSTRetido": icms.get("vICMSSTRet"),

        # ----------------------------------------------------
        # FCP
        # ----------------------------------------------------
        "baseFCP": icms.get("vBCFCP"),
        "aliquotaFCP": icms.get("pFCP"),
        "valorFCP": icms.get("vFCP"),

        "baseFCPST": icms.get("vBCFCPST"),
        "aliquotaFCPST": icms.get("pFCPST"),
        "valorFCPST": icms.get("vFCPST"),

        "baseFCPSTRetido": icms.get("vBCFCPSTRet"),
        "aliquotaFCPSTRetido": icms.get("pFCPSTRet"),
        "valorFCPSTRetido": icms.get("vFCPSTRet"),

        # ----------------------------------------------------
        # ICMS EFETIVO
        # ----------------------------------------------------
        "percentualReducaoBCEfetiva": icms.get("pRedBCEfet"),
        "baseICMSEfetivo": icms.get("vBCEfet"),
        "aliquotaICMSEfetivo": icms.get("pICMSEfet"),
        "valorICMSEfetivo": icms.get("vICMSEfet"),

        # ----------------------------------------------------
        # SIMPLES NACIONAL
        # ----------------------------------------------------
        "aliquotaCreditoSN": icms.get("pCredSN"),
        "valorCreditoSN": icms.get("vCredICMSSN"),

        # ----------------------------------------------------
        # DIFAL
        # ----------------------------------------------------
        "baseDIFAL": difal.get("vBCUFDest"),
        "baseFCPUFDestino": difal.get("vBCFCPUFDest"),
        "aliquotaFCPUFDestino": difal.get("pFCPUFDest"),
        "valorFCPUFDestino": difal.get("vFCPUFDest"),
        "aliquotaDestino": difal.get("pICMSUFDest"),
        "aliquotaInterestadual": difal.get("pICMSInter"),
        "percentualPartilhaDestino": difal.get("pICMSInterPart"),
        "valorICMSDestino": difal.get("vICMSUFDest"),
        "valorICMSRemetente": difal.get("vICMSUFRemet"),

        # ----------------------------------------------------
        # PIS
        # ----------------------------------------------------
        "cstPIS": pis.get("CST"),
        "basePIS": pis.get("vBC"),
        "aliquotaPIS": pis.get("pPIS"),
        "quantidadeBasePIS": pis.get("qBCProd"),
        "aliquotaValorPIS": pis.get("vAliqProd"),
        "valorPIS": pis.get("vPIS"),

        # ----------------------------------------------------
        # COFINS
        # ----------------------------------------------------
        "cstCOFINS": cofins.get("CST"),
        "baseCOFINS": cofins.get("vBC"),
        "aliquotaCOFINS": cofins.get("pCOFINS"),
        "quantidadeBaseCOFINS": cofins.get("qBCProd"),
        "aliquotaValorCOFINS": cofins.get("vAliqProd"),
        "valorCOFINS": cofins.get("vCOFINS"),

        # ----------------------------------------------------
        # IPI
        # ----------------------------------------------------
        "cstIPI": ipi.get("CST"),
        "codigoEnquadramentoIPI": ipi_container.get("cEnq"),
        "baseIPI": ipi.get("vBC"),
        "aliquotaIPI": ipi.get("pIPI"),
        "quantidadeBaseIPI": ipi.get("qUnid"),
        "valorUnidadeIPI": ipi.get("vUnid"),
        "valorIPI": ipi.get("vIPI"),

        # ----------------------------------------------------
        # IMPOSTO DE IMPORTAÇÃO
        # ----------------------------------------------------
        "baseII": ii.get("vBC"),
        "despesasAduaneiras": ii.get("vDespAdu"),
        "valorII": ii.get("vII"),
        "valorIOF": ii.get("vIOF"),

        # ----------------------------------------------------
        # ISSQN
        # ----------------------------------------------------
        "baseISSQN": issqn.get("vBC"),
        "aliquotaISSQN": issqn.get("vAliq"),
        "valorISSQN": issqn.get("vISSQN"),
        "codigoMunicipioISSQN": issqn.get("cMunFG"),
        "codigoListaServico": issqn.get("cListServ"),
        "indicadorISS": issqn.get("indISS"),
        "codigoServicoMunicipal": issqn.get("cServico"),

        # ----------------------------------------------------
        # IBS / CBS
        # ----------------------------------------------------
        "cstIBSCBS": ibscbs.get("CST"),
        "classificacaoTributariaIBSCBS": ibscbs.get("cClassTrib"),
        "baseIBSCBS": value(regular, "vBC"),
        "aliquotaIBSUF": value(regular, "gIBSUF/pIBSUF"),
        "valorIBSUF": value(regular, "gIBSUF/vIBSUF"),
        "aliquotaIBSMunicipio": value(regular, "gIBSMun/pIBSMun"),
        "valorIBSMunicipio": value(regular, "gIBSMun/vIBSMun"),
        "aliquotaCBS": value(regular, "gCBS/pCBS"),
        "valorIBS": value(regular, "vIBS"),
        "valorCBS": value(regular, "gCBS/vCBS"),

        # ----------------------------------------------------
        # OUTRAS INFORMAÇÕES
        # ----------------------------------------------------
        "valorTributosAproximados": value(detail.get("imposto"), "vTotTrib"),
        "informacaoAdicional": value(det, "infAdProd"),
    }

    return item


# ============================================================
# PAGAMENTOS / TRANSPORTE
# ============================================================

def extract_payments(inf_nfe):
    payments = []

    pag = find_first(inf_nfe, "pag")

    if pag is None:
        return payments, None

    details = find_all(pag, "detPag")
    if inf_nfe.get("versao") == "3.10":
        details = [p for p in inf_nfe if local_name(p.tag) == "pag"]
    for det_pag in details:
        payments.append({
            "indicadorPagamento": get_text(det_pag, "indPag"),
            "tipoPagamento": get_text(det_pag, "tPag"),
            "descricaoPagamento": get_text(det_pag, "xPag"),
            "valorPagamento": get_money(det_pag, "vPag"),
        })

    return payments, get_money(pag, "vTroco")


def extract_transport(inf_nfe):
    transp = find_first(inf_nfe, "transp")

    if transp is None:
        return None

    transporta = find_first(transp, "transporta")
    veic = find_first(transp, "veicTransp")
    vol = find_first(transp, "vol")

    return {
        "modalidadeFrete": get_text(transp, "modFrete"),
        "transportadoraNome": get_text(transporta, "xNome"),
        "transportadoraDocumento": (
            get_text(transporta, "CNPJ")
            or get_text(transporta, "CPF")
        ),
        "transportadoraIE": get_text(transporta, "IE"),
        "transportadoraEndereco": get_text(transporta, "xEnder"),
        "transportadoraMunicipio": get_text(transporta, "xMun"),
        "transportadoraUF": get_text(transporta, "UF"),
        "placa": get_text(veic, "placa"),
        "ufVeiculo": get_text(veic, "UF"),
        "rntc": get_text(veic, "RNTC"),
        "quantidadeVolumes": get_text(vol, "qVol"),
        "especieVolumes": get_text(vol, "esp"),
        "pesoLiquido": get_text(vol, "pesoL"),
        "pesoBruto": get_text(vol, "pesoB"),
    }


# ============================================================
# NORMALIZAR NF-e
# ============================================================

def normalize_nfe(root, filename):
    inf_nfe = child(root, "NFe/infNFe") if root.tag.endswith("nfeProc") else child(root,"infNFe")

    if inf_nfe is None:
        return None

    ide = find_first(inf_nfe, "ide")
    emit = find_first(inf_nfe, "emit")
    dest = find_first(inf_nfe, "dest")
    total = find_first(inf_nfe, "total")
    icms_tot = find_first(total, "ICMSTot")
    issqn_tot = find_first(total, "ISSQNtot")
    inf_adic = find_first(inf_nfe, "infAdic")

    emitente = extract_party(emit, "enderEmit")
    destinatario = extract_party(dest, "enderDest")
    status_data = extract_status(root)

    itens = [
        normalize_item(det)
        for det in find_all(inf_nfe, "det")
    ]

    data_emissao = (
        get_text(ide, "dhEmi")
        or get_text(ide, "dEmi")
    )

    ano_emissao = None
    mes_emissao = None

    if data_emissao and len(data_emissao) >= 7:
        ano_emissao = data_emissao[0:4]
        mes_emissao = data_emissao[5:7]

    tp_nf = get_text(ide, "tpNF")

    if tp_nf == "0":
        tipo_operacao = "ENTRADA"
    elif tp_nf == "1":
        tipo_operacao = "SAIDA"
    else:
        tipo_operacao = None

    pagamentos, troco = extract_payments(inf_nfe)
    transporte = extract_transport(inf_nfe)

    inf_ad_fisco = get_text(inf_adic, "infAdFisco")
    inf_cpl = get_text(inf_adic, "infCpl")

    infos = []

    if inf_ad_fisco:
        infos.append(f"FISCO: {inf_ad_fisco}")

    if inf_cpl:
        infos.append(inf_cpl)

    info_complementar = (
        "\n\n".join(infos)
        if infos
        else "Nenhuma informação complementar registrada na nota."
    )

    # Totais calculados a partir dos itens, úteis para a leitura individual.
    base_pis_itens = sum_item_field(itens, "basePIS")
    base_cofins_itens = sum_item_field(itens, "baseCOFINS")
    base_icms_diferido_itens = sum_item_field(
        [i for i in itens if (amount(i.get("valorICMSDiferido")) or 0)>0], "baseICMS")
    valor_icms_diferido_itens = sum_item_field(itens, "valorICMSDiferido")
    credito_sn_itens = sum_item_field(itens, "valorCreditoSN")

    result = {
        # ====================================================
        # CONTROLE
        # ====================================================
        "arquivo": filename,
        "chave": extract_nfe_key(inf_nfe),

        # ====================================================
        # IDENTIFICAÇÃO
        # ====================================================
        "numero": get_text(ide, "nNF"),
        "serie": get_text(ide, "serie"),
        "modelo": get_text(ide, "mod"),
        "codigoUF": get_text(ide, "cUF"),
        "codigoNumerico": get_text(ide, "cNF"),
        "naturezaOperacao": get_text(ide, "natOp"),
        "tipoOperacao": tipo_operacao,
        "tipoOperacaoCodigo": tp_nf,
        "finalidade": get_text(ide, "finNFe"),
        "destinoOperacao": get_text(ide, "idDest"),
        "tipoImpressao": get_text(ide, "tpImp"),
        "tipoEmissao": get_text(ide, "tpEmis"),
        "digitoVerificador": get_text(ide, "cDV"),
        "ambiente": get_text(ide, "tpAmb"),
        "consumidorFinal": get_text(ide, "indFinal"),
        "presencaComprador": get_text(ide, "indPres"),
        "intermediador": get_text(ide, "indIntermed"),
        "processoEmissao": get_text(ide, "procEmi"),
        "versaoProcesso": get_text(ide, "verProc"),
        "codigoMunicipioFatoGerador": get_text(ide, "cMunFG"),

        # ====================================================
        # DATA
        # ====================================================
        "dataEmissao": data_emissao,
        "dataSaidaEntrada": get_text(ide, "dhSaiEnt"),
        "anoEmissao": ano_emissao,
        "mesEmissao": mes_emissao,

        # ====================================================
        # STATUS / PROTOCOLO
        # ====================================================
        "status": status_data["status"],
        "cStat": status_data["cStat"],
        "motivoStatus": status_data["motivoStatus"],
        "numeroProtocolo": status_data["numeroProtocolo"],
        "dataRecebimento": status_data["dataRecebimento"],

        # ====================================================
        # EMITENTE
        # ====================================================
        "emitenteNome": emitente["nome"] or emitente["fantasia"],
        "emitenteFantasia": emitente["fantasia"],
        "emitenteDocumento": emitente["documento"],
        "emitenteIE": emitente["ie"],
        "emitenteIEST": emitente["iest"],
        "emitenteIM": emitente["im"],
        "emitenteSUFRAMA": emitente["suframa"],
        "emitenteEmail": emitente["email"],
        "emitenteUF": emitente["uf"],
        "emitenteMunicipio": emitente["municipio"],
        "emitenteCodigoMunicipio": emitente["codigoMunicipio"],
        "emitenteCEP": emitente["cep"],
        "emitenteEndereco": emitente["enderecoFormatado"],

        # ====================================================
        # DESTINATÁRIO
        # ====================================================
        "destinatarioNome": destinatario["nome"],
        "destinatarioDocumento": destinatario["documento"],
        "destinatarioIE": destinatario["ie"],
        "destinatarioIndicadorIE": destinatario["indIEDest"],
        "destinatarioEmail": destinatario["email"],
        "destinatarioUF": destinatario["uf"],
        "destinatarioMunicipio": destinatario["municipio"],
        "destinatarioCodigoMunicipio": destinatario["codigoMunicipio"],
        "destinatarioCEP": destinatario["cep"],
        "destinatarioEndereco": destinatario["enderecoFormatado"],

        # ====================================================
        # TOTAIS DA OPERAÇÃO
        # ====================================================
        "vNF": get_money(icms_tot, "vNF"),
        "vProd": get_money(icms_tot, "vProd"),
        "vDesc": get_money(icms_tot, "vDesc"),
        "vFrete": get_money(icms_tot, "vFrete"),
        "vSeg": get_money(icms_tot, "vSeg"),
        "vOutro": get_money(icms_tot, "vOutro"),
        "vTotTrib": get_money(icms_tot, "vTotTrib"),

        # ====================================================
        # ICMS / ST
        # ====================================================
        "vBC": get_money(icms_tot, "vBC"),
        "vICMS": get_money(icms_tot, "vICMS"),
        "vICMSDeson": get_money(icms_tot, "vICMSDeson"),
        "vBCST": get_money(icms_tot, "vBCST"),
        "vST": get_money(icms_tot, "vST"),

        # ====================================================
        # FCP / DIFAL
        # ====================================================
        "vFCP": get_money(icms_tot, "vFCP"),
        "vFCPST": get_money(icms_tot, "vFCPST"),
        "vFCPSTRet": get_money(icms_tot, "vFCPSTRet"),
        "vFCPUFDest": get_money(icms_tot, "vFCPUFDest"),
        "vICMSUFDest": get_money(icms_tot, "vICMSUFDest"),
        "vICMSUFRemet": get_money(icms_tot, "vICMSUFRemet"),

        # ====================================================
        # FEDERAIS
        # ====================================================
        "vIPI": get_money(icms_tot, "vIPI"),
        "vIPIDevol": get_money(icms_tot, "vIPIDevol"),
        "vII": get_money(icms_tot, "vII"),
        "vPIS": get_money(icms_tot, "vPIS"),
        "vCOFINS": get_money(icms_tot, "vCOFINS"),

        # ====================================================
        # ISSQN
        # ====================================================
        "vServ": get_money(issqn_tot, "vServ"),
        "vBCISSQN": get_money(issqn_tot, "vBC"),
        "vISSQN": value(issqn_tot, "vISS"),

        # ====================================================
        # REFORMA TRIBUTÁRIA
        # ====================================================
        "vIBS": value(total,"IBSCBSTot/gIBS/vIBS"),
        "vIBSUF": value(total,"IBSCBSTot/gIBS/gIBSUF/vIBSUF"),
        "vIBSMun": value(total,"IBSCBSTot/gIBS/gIBSMun/vIBSMun"),
        "vNFTot": value(total,"vNFTot"),
        "vProdLiqTot": value(total,"vProdLiqTot"),
        "vCBS": value(total,"IBSCBSTot/gCBS/vCBS"),

        # ====================================================
        # TOTAIS CALCULADOS DOS ITENS
        # ====================================================
        "basePISTotalItens": base_pis_itens,
        "baseCOFINSTotalItens": base_cofins_itens,
        "baseICMSDiferidoTotalItens": base_icms_diferido_itens,
        "valorICMSDiferidoTotalItens": valor_icms_diferido_itens,
        "creditoSNTotalItens": credito_sn_itens,

        # ====================================================
        # INFORMAÇÕES ADICIONAIS
        # ====================================================
        "informacaoAdicionalFisco": inf_ad_fisco,
        "informacaoComplementar": inf_cpl,
        "informacaoComplementarFormatada": info_complementar,

        # ====================================================
        # PAGAMENTO / TRANSPORTE
        # ====================================================
        "pagamentos": pagamentos,
        "valorTroco": troco,
        "transporte": transporte,

        # ====================================================
        # ESTRUTURAS SEMÂNTICAS PARA O LEITOR INDIVIDUAL
        # ====================================================
        "emitente": emitente,
        "destinatario": destinatario,

        # ====================================================
        # ESTATÍSTICAS / ITENS
        # ====================================================
        "quantidadeItens": len(itens),
        "itens": itens,
    }

    from app.fiscal.document import valid_key
    result["chaveValida"] = valid_key(result["chave"])
    result["ambiente"] = value(ide,"tpAmb")
    if result["status"] in ("AUTORIZADA","CANCELADA","DENEGADA") and (
        not result["chaveValida"] or result["chave"] != value(root,"protNFe/infProt/chNFe")
        or not result["numeroProtocolo"] or result["ambiente"] not in ("1","2")
        or result["ambiente"] != value(root,"protNFe/infProt/tpAmb")
        or result["modelo"] not in ("55","65") or result["modelo"] != result["chave"][20:22]):
        result["status"] = "DESCONHECIDA"
    return result
