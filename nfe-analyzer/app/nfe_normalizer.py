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
    return get_text(root, tag_name, "0.00")


def get_percent(root, tag_name):
    return get_text(root, tag_name, "0")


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


def decimal_value(value):
    try:
        return Decimal(str(value or "0"))
    except (InvalidOperation, ValueError, TypeError):
        return Decimal("0")


def decimal_to_text(value):
    return format(value, "f")


def sum_item_field(items, field):
    total = Decimal("0")

    for item in items:
        total += decimal_value(item.get(field))

    return decimal_to_text(total)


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
    inf_prot = find_first(root, "infProt")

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
    elif c_stat in {"101", "151", "135"}:
        status = "CANCELADA"
    elif c_stat in {"110", "205", "301", "302", "303"}:
        status = "DENEGADA"
    else:
        status = "REJEITADA"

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

    if len(key) == 44 and key.isdigit():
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
    prod = find_first(det, "prod")
    imposto = find_first(det, "imposto")

    icms_container = find_first(imposto, "ICMS")
    icms = find_tax_child(icms_container, ("ICMS",))

    pis_container = find_first(imposto, "PIS")
    pis = find_tax_child(pis_container, ("PIS",))

    cofins_container = find_first(imposto, "COFINS")
    cofins = find_tax_child(cofins_container, ("COFINS",))

    ipi_container = find_first(imposto, "IPI")
    ipi = find_tax_child(ipi_container, ("IPITrib", "IPINT"))

    issqn = find_first(imposto, "ISSQN")
    ii = find_first(imposto, "II")
    difal = find_first(imposto, "ICMSUFDest")
    ibscbs = find_first(imposto, "IBSCBS")

    cst = get_text(icms, "CST")
    csosn = get_text(icms, "CSOSN")

    # --------------------------------------------------------
    # IDENTIFICAÇÃO / PRODUTO
    # --------------------------------------------------------

    item = {
        "item": det.attrib.get("nItem"),
        "codigoProduto": get_text(prod, "cProd"),
        "descricaoProduto": get_text(prod, "xProd"),
        "ean": get_text(prod, "cEAN"),
        "ncm": get_text(prod, "NCM"),
        "nve": get_text(prod, "NVE"),
        "cest": get_text(prod, "CEST"),
        "indEscala": get_text(prod, "indEscala"),
        "cnpjFab": get_text(prod, "CNPJFab"),
        "cBenef": get_text(prod, "cBenef"),
        "cfop": get_text(prod, "CFOP"),

        "pedido": get_text(prod, "xPed"),
        "itemPedido": get_text(prod, "nItemPed"),

        "unidade": get_text(prod, "uCom"),
        "quantidade": get_text(prod, "qCom", "0"),
        "valorUnitario": get_money(prod, "vUnCom"),
        "valorProduto": get_money(prod, "vProd"),

        "eanTributavel": get_text(prod, "cEANTrib"),
        "unidadeTributavel": get_text(prod, "uTrib"),
        "quantidadeTributavel": get_text(prod, "qTrib", "0"),
        "valorUnitarioTributavel": get_money(prod, "vUnTrib"),

        "valorFrete": get_money(prod, "vFrete"),
        "valorSeguro": get_money(prod, "vSeg"),
        "valorDesconto": get_money(prod, "vDesc"),
        "valorOutro": get_money(prod, "vOutro"),
        "compoeTotal": get_text(prod, "indTot"),

        # ----------------------------------------------------
        # ICMS PRÓPRIO
        # ----------------------------------------------------
        "origemMercadoria": get_text(icms, "orig"),
        "cst": cst,
        "csosn": csosn,
        "cstCsosn": cst or csosn,

        "modalidadeBC": get_text(icms, "modBC"),
        "baseICMS": get_money(icms, "vBC"),
        "percentualReducaoBC": get_percent(icms, "pRedBC"),
        "aliquotaICMS": get_percent(icms, "pICMS"),
        "valorICMS": get_money(icms, "vICMS"),

        "valorICMSOperacao": get_money(icms, "vICMSOp"),
        "percentualDiferimento": get_percent(icms, "pDif"),
        "valorICMSDiferido": get_money(icms, "vICMSDif"),

        "valorICMSDesonerado": get_money(icms, "vICMSDeson"),
        "motivoDesoneracao": get_text(icms, "motDesICMS"),

        # ----------------------------------------------------
        # ICMS ST DA OPERAÇÃO
        # ----------------------------------------------------
        "modalidadeBCST": get_text(icms, "modBCST"),
        "percentualMVA": get_percent(icms, "pMVAST"),
        "percentualReducaoBCST": get_percent(icms, "pRedBCST"),
        "baseICMSST": get_money(icms, "vBCST"),
        "aliquotaICMSST": get_percent(icms, "pICMSST"),
        "valorICMSST": get_money(icms, "vICMSST"),

        # ----------------------------------------------------
        # ICMS ST RETIDO ANTERIORMENTE
        # ----------------------------------------------------
        "baseICMSSTRetido": get_money(icms, "vBCSTRet"),
        "aliquotaICMSSTRetido": get_percent(icms, "pST"),
        "valorICMSSubstituto": get_money(icms, "vICMSSubstituto"),
        "valorICMSSTRetido": get_money(icms, "vICMSSTRet"),

        # ----------------------------------------------------
        # FCP
        # ----------------------------------------------------
        "baseFCP": get_money(icms, "vBCFCP"),
        "aliquotaFCP": get_percent(icms, "pFCP"),
        "valorFCP": get_money(icms, "vFCP"),

        "baseFCPST": get_money(icms, "vBCFCPST"),
        "aliquotaFCPST": get_percent(icms, "pFCPST"),
        "valorFCPST": get_money(icms, "vFCPST"),

        "baseFCPSTRetido": get_money(icms, "vBCFCPSTRet"),
        "aliquotaFCPSTRetido": get_percent(icms, "pFCPSTRet"),
        "valorFCPSTRetido": get_money(icms, "vFCPSTRet"),

        # ----------------------------------------------------
        # ICMS EFETIVO
        # ----------------------------------------------------
        "percentualReducaoBCEfetiva": get_percent(icms, "pRedBCEfet"),
        "baseICMSEfetivo": get_money(icms, "vBCEfet"),
        "aliquotaICMSEfetivo": get_percent(icms, "pICMSEfet"),
        "valorICMSEfetivo": get_money(icms, "vICMSEfet"),

        # ----------------------------------------------------
        # SIMPLES NACIONAL
        # ----------------------------------------------------
        "aliquotaCreditoSN": get_percent(icms, "pCredSN"),
        "valorCreditoSN": get_money(icms, "vCredICMSSN"),

        # ----------------------------------------------------
        # DIFAL
        # ----------------------------------------------------
        "baseDIFAL": get_money(difal, "vBCUFDest"),
        "baseFCPUFDestino": get_money(difal, "vBCFCPUFDest"),
        "aliquotaFCPUFDestino": get_percent(difal, "pFCPUFDest"),
        "valorFCPUFDestino": get_money(difal, "vFCPUFDest"),
        "aliquotaDestino": get_percent(difal, "pICMSUFDest"),
        "aliquotaInterestadual": get_percent(difal, "pICMSInter"),
        "percentualPartilhaDestino": get_percent(difal, "pICMSInterPart"),
        "valorICMSDestino": get_money(difal, "vICMSUFDest"),
        "valorICMSRemetente": get_money(difal, "vICMSUFRemet"),

        # ----------------------------------------------------
        # PIS
        # ----------------------------------------------------
        "cstPIS": get_text(pis, "CST"),
        "basePIS": get_money(pis, "vBC"),
        "aliquotaPIS": get_percent(pis, "pPIS"),
        "quantidadeBasePIS": get_text(pis, "qBCProd", "0"),
        "aliquotaValorPIS": get_money(pis, "vAliqProd"),
        "valorPIS": get_money(pis, "vPIS"),

        # ----------------------------------------------------
        # COFINS
        # ----------------------------------------------------
        "cstCOFINS": get_text(cofins, "CST"),
        "baseCOFINS": get_money(cofins, "vBC"),
        "aliquotaCOFINS": get_percent(cofins, "pCOFINS"),
        "quantidadeBaseCOFINS": get_text(cofins, "qBCProd", "0"),
        "aliquotaValorCOFINS": get_money(cofins, "vAliqProd"),
        "valorCOFINS": get_money(cofins, "vCOFINS"),

        # ----------------------------------------------------
        # IPI
        # ----------------------------------------------------
        "cstIPI": get_text(ipi, "CST"),
        "codigoEnquadramentoIPI": get_text(ipi_container, "cEnq"),
        "baseIPI": get_money(ipi, "vBC"),
        "aliquotaIPI": get_percent(ipi, "pIPI"),
        "quantidadeBaseIPI": get_text(ipi, "qUnid", "0"),
        "valorUnidadeIPI": get_money(ipi, "vUnid"),
        "valorIPI": get_money(ipi, "vIPI"),

        # ----------------------------------------------------
        # IMPOSTO DE IMPORTAÇÃO
        # ----------------------------------------------------
        "baseII": get_money(ii, "vBC"),
        "despesasAduaneiras": get_money(ii, "vDespAdu"),
        "valorII": get_money(ii, "vII"),
        "valorIOF": get_money(ii, "vIOF"),

        # ----------------------------------------------------
        # ISSQN
        # ----------------------------------------------------
        "baseISSQN": get_money(issqn, "vBC"),
        "aliquotaISSQN": get_percent(issqn, "vAliq"),
        "valorISSQN": get_money(issqn, "vISSQN"),
        "codigoMunicipioISSQN": get_text(issqn, "cMunFG"),
        "codigoListaServico": get_text(issqn, "cListServ"),
        "indicadorISS": get_text(issqn, "indISS"),
        "codigoServicoMunicipal": get_text(issqn, "cServico"),

        # ----------------------------------------------------
        # IBS / CBS
        # ----------------------------------------------------
        "cstIBSCBS": get_text(ibscbs, "CST"),
        "classificacaoTributariaIBSCBS": get_text(ibscbs, "cClassTrib"),
        "baseIBSCBS": get_money(ibscbs, "vBC"),
        "aliquotaIBSUF": get_percent(ibscbs, "pIBSUF"),
        "valorIBSUF": get_money(ibscbs, "vIBSUF"),
        "aliquotaIBSMunicipio": get_percent(ibscbs, "pIBSMun"),
        "valorIBSMunicipio": get_money(ibscbs, "vIBSMun"),
        "aliquotaCBS": get_percent(ibscbs, "pCBS"),
        "valorIBS": get_money(ibscbs, "vIBS"),
        "valorCBS": get_money(ibscbs, "vCBS"),

        # ----------------------------------------------------
        # OUTRAS INFORMAÇÕES
        # ----------------------------------------------------
        "valorTributosAproximados": get_money(imposto, "vTotTrib"),
        "informacaoAdicional": get_text(det, "infAdProd"),
    }

    return item


# ============================================================
# PAGAMENTOS / TRANSPORTE
# ============================================================

def extract_payments(inf_nfe):
    payments = []

    pag = find_first(inf_nfe, "pag")

    if pag is None:
        return payments, "0.00"

    for det_pag in find_all(pag, "detPag"):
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
    inf_nfe = find_first(root, "infNFe")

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
    base_icms_diferido_itens = decimal_to_text(sum(
        (
            decimal_value(item.get("baseICMS"))
            if decimal_value(item.get("valorICMSDiferido")) > 0
            else Decimal("0")
        )
        for item in itens
    ))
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
        "vISSQN": get_money(issqn_tot, "vISSQN"),

        # ====================================================
        # REFORMA TRIBUTÁRIA
        # ====================================================
        "vIBS": get_money(total, "vIBS"),
        "vCBS": get_money(total, "vCBS"),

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

    return result


# ============================================================
# EVENTO DE CANCELAMENTO
# ============================================================

def extract_cancellation_event(root, filename):
    inf_evento = find_first(root, "infEvento")

    if inf_evento is None:
        return None

    tipo_evento = get_text(inf_evento, "tpEvento")
    descricao = get_text(root, "descEvento", "")

    cancelamento = (
        tipo_evento == "110111"
        or "CANCELAMENTO" in descricao.upper()
    )

    if not cancelamento:
        return None

    det_evento = find_first(root, "detEvento")
    ret_evento = find_first(root, "retEvento")

    return {
        "arquivo": filename,
        "chave": get_text(inf_evento, "chNFe"),
        "tipoEvento": tipo_evento,
        "descricao": descricao or "Cancelamento",
        "dataEvento": get_text(inf_evento, "dhEvento"),
        "numeroProtocolo": (
            get_text(det_evento, "nProt")
            or get_text(ret_evento, "nProt")
        ),
        "justificativa": get_text(det_evento, "xJust"),
        "cStat": get_text(ret_evento, "cStat"),
        "motivo": get_text(ret_evento, "xMotivo"),
    }
