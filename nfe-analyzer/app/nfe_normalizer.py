# ============================================================
# NF-e NORMALIZER
# ============================================================
#
# Responsabilidade:
#
# XML de NF-e
#      ↓
# Objeto Python padronizado
#
# Este arquivo NÃO conhece ZIP, FastAPI, filtros ou agrupamentos.
# Ele apenas entende XML de NF-e.
# ============================================================


# ============================================================
# UTILITÁRIOS XML
# ============================================================

def local_name(tag):
    """
    Remove namespaces das tags.

    Exemplo:

    {http://www.portalfiscal.inf.br/nfe}infNFe

    vira:

    infNFe
    """

    if "}" in tag:
        return tag.split("}", 1)[1]

    return tag


def find_first(root, tag_name):
    """
    Procura o primeiro elemento com determinado nome,
    ignorando namespaces.
    """

    if root is None:
        return None

    for element in root.iter():

        if local_name(element.tag) == tag_name:
            return element

    return None


def find_all(root, tag_name):
    """
    Procura todos os elementos com determinado nome,
    ignorando namespaces.
    """

    if root is None:
        return []

    return [
        element
        for element in root.iter()
        if local_name(element.tag) == tag_name
    ]


def get_text(root, tag_name, default=None):
    """
    Retorna o conteúdo textual da primeira tag encontrada.
    """

    element = find_first(
        root,
        tag_name
    )

    if element is None:
        return default

    if element.text is None:
        return default

    value = element.text.strip()

    if not value:
        return default

    return value


def get_money(root, tag_name):
    """
    Retorna valores monetários como texto decimal.

    Mantemos como string neste estágio para não perder
    precisão financeira.

    Exemplo:

    "1234.56"
    """

    return get_text(
        root,
        tag_name,
        "0.00"
    )


# ============================================================
# STATUS DA NF-e
# ============================================================

def extract_status(root):
    """
    Interpreta o protocolo da NF-e.
    """

    inf_prot = find_first(
        root,
        "infProt"
    )

    if inf_prot is None:

        return {
            "status": "PENDENTE",
            "cStat": "",
            "motivoStatus": "Nenhum protocolo de autorização encontrado."
        }

    c_stat = get_text(
        inf_prot,
        "cStat",
        ""
    )

    motivo = get_text(
        inf_prot,
        "xMotivo",
        ""
    )

    # Autorizada
    if c_stat in {
        "100",
        "150"
    }:

        status = "AUTORIZADA"

    # Cancelada
    elif c_stat in {
        "101",
        "151",
        "135"
    }:

        status = "CANCELADA"

    # Denegada
    elif c_stat in {
        "110",
        "205",
        "301",
        "302",
        "303"
    }:

        status = "DENEGADA"

    else:

        status = "REJEITADA"

    return {
        "status": status,
        "cStat": c_stat,
        "motivoStatus": motivo
    }


# ============================================================
# CHAVE DA NF-e
# ============================================================

def extract_nfe_key(inf_nfe):
    """
    Obtém a chave pelo atributo Id do infNFe.

    Exemplo:

    Id="NFe4126...."
    """

    if inf_nfe is None:
        return None

    raw_id = inf_nfe.attrib.get(
        "Id"
    )

    if not raw_id:
        return None

    key = raw_id.replace(
        "NFe",
        ""
    ).strip()

    if (
        len(key) == 44
        and key.isdigit()
    ):
        return key

    return None


# ============================================================
# EMITENTE / DESTINATÁRIO
# ============================================================

def extract_party(node, address_tag):
    """
    Extrai dados de emitente ou destinatário.
    """

    if node is None:

        return {
            "nome": None,
            "fantasia": None,
            "documento": None,
            "ie": None,
            "uf": None,
            "municipio": None,
            "codigoMunicipio": None,
            "cep": None
        }

    endereco = find_first(
        node,
        address_tag
    )

    documento = (
        get_text(node, "CNPJ")
        or get_text(node, "CPF")
    )

    return {

        "nome": get_text(
            node,
            "xNome"
        ),

        "fantasia": get_text(
            node,
            "xFant"
        ),

        "documento": documento,

        "ie": get_text(
            node,
            "IE"
        ),

        "uf": get_text(
            endereco,
            "UF"
        ),

        "municipio": get_text(
            endereco,
            "xMun"
        ),

        "codigoMunicipio": get_text(
            endereco,
            "cMun"
        ),

        "cep": get_text(
            endereco,
            "CEP"
        )
    }


# ============================================================
# ITEM DA NF-e
# ============================================================

def normalize_item(det):
    """
    Normaliza um item/produto da NF-e.
    """

    prod = find_first(
        det,
        "prod"
    )

    imposto = find_first(
        det,
        "imposto"
    )

    # --------------------------------------------------------
    # IMPOSTOS
    # --------------------------------------------------------

    icms = find_first(
        imposto,
        "ICMS"
    )

    pis = find_first(
        imposto,
        "PIS"
    )

    cofins = find_first(
        imposto,
        "COFINS"
    )

    ipi = find_first(
        imposto,
        "IPI"
    )

    issqn = find_first(
        imposto,
        "ISSQN"
    )

    difal = find_first(
        imposto,
        "ICMSUFDest"
    )

    ibscbs = find_first(
        imposto,
        "IBSCBS"
    )

    # --------------------------------------------------------
    # CST / CSOSN
    # --------------------------------------------------------

    cst = None
    csosn = None

    if icms is not None:

        cst = get_text(
            icms,
            "CST"
        )

        csosn = get_text(
            icms,
            "CSOSN"
        )

    # --------------------------------------------------------
    # ITEM
    # --------------------------------------------------------

    return {

        # Identificação
        "item": det.attrib.get(
            "nItem"
        ),

        "codigoProduto": get_text(
            prod,
            "cProd"
        ),

        "descricaoProduto": get_text(
            prod,
            "xProd"
        ),

        "ncm": get_text(
            prod,
            "NCM"
        ),

        "cest": get_text(
            prod,
            "CEST"
        ),

        "cfop": get_text(
            prod,
            "CFOP"
        ),

        "cBenef": get_text(
            prod,
            "cBenef"
        ),

        # Pedido
        "pedido": get_text(
            prod,
            "xPed"
        ),

        "itemPedido": get_text(
            prod,
            "nItemPed"
        ),

        # Comercial
        "unidade": get_text(
            prod,
            "uCom"
        ),

        "quantidade": get_text(
            prod,
            "qCom",
            "0"
        ),

        "valorUnitario": get_money(
            prod,
            "vUnCom"
        ),

        "valorProduto": get_money(
            prod,
            "vProd"
        ),

        "valorDesconto": get_money(
            prod,
            "vDesc"
        ),

        "valorFrete": get_money(
            prod,
            "vFrete"
        ),

        "valorSeguro": get_money(
            prod,
            "vSeg"
        ),

        "valorOutro": get_money(
            prod,
            "vOutro"
        ),

        # ----------------------------------------------------
        # ICMS
        # ----------------------------------------------------

        "origemMercadoria": get_text(
            icms,
            "orig"
        ),

        "cst": cst,

        "csosn": csosn,

        "cstCsosn": (
            cst
            or csosn
        ),

        "baseICMS": (
            get_text(
                icms,
                "vBC"
            )
            or get_text(
                icms,
                "vBCSTRet"
            )
            or "0.00"
        ),

        "aliquotaICMS": (
            get_text(
                icms,
                "pICMS"
            )
            or get_text(
                icms,
                "pST"
            )
            or "0.00"
        ),

        "valorICMS": get_money(
            icms,
            "vICMS"
        ),

        "valorICMSDesonerado": get_money(
            icms,
            "vICMSDeson"
        ),

        "percentualReducaoBC": get_text(
            icms,
            "pRedBC",
            "0"
        ),

        # ----------------------------------------------------
        # ICMS ST
        # ----------------------------------------------------

        "baseICMSST": (
            get_text(
                icms,
                "vBCST"
            )
            or get_text(
                icms,
                "vBCSTRet"
            )
            or "0.00"
        ),

        "valorICMSST": (
            get_text(
                icms,
                "vICMSST"
            )
            or get_text(
                icms,
                "vICMSSTRet"
            )
            or "0.00"
        ),

        # ----------------------------------------------------
        # DIFERIMENTO
        # ----------------------------------------------------

        "percentualDiferimento": get_text(
            icms,
            "pDif",
            "0"
        ),

        "valorICMSDiferido": get_money(
            icms,
            "vICMSDif"
        ),

        # ----------------------------------------------------
        # FCP
        # ----------------------------------------------------

        "valorFCP": get_money(
            icms,
            "vFCP"
        ),

        "valorFCPST": get_money(
            icms,
            "vFCPST"
        ),

        # ----------------------------------------------------
        # DIFAL
        # ----------------------------------------------------

        "baseDIFAL": get_money(
            difal,
            "vBCUFDest"
        ),

        "aliquotaDestino": get_text(
            difal,
            "pICMSUFDest",
            "0"
        ),

        "aliquotaInterestadual": get_text(
            difal,
            "pICMSInter",
            "0"
        ),

        "valorICMSDestino": get_money(
            difal,
            "vICMSUFDest"
        ),

        "valorICMSRemetente": get_money(
            difal,
            "vICMSUFRemet"
        ),

        "valorFCPUFDestino": get_money(
            difal,
            "vFCPUFDest"
        ),

        # ----------------------------------------------------
        # PIS
        # ----------------------------------------------------

        "cstPIS": get_text(
            pis,
            "CST"
        ),

        "basePIS": get_money(
            pis,
            "vBC"
        ),

        "aliquotaPIS": get_text(
            pis,
            "pPIS",
            "0"
        ),

        "valorPIS": get_money(
            pis,
            "vPIS"
        ),

        # ----------------------------------------------------
        # COFINS
        # ----------------------------------------------------

        "cstCOFINS": get_text(
            cofins,
            "CST"
        ),

        "baseCOFINS": get_money(
            cofins,
            "vBC"
        ),

        "aliquotaCOFINS": get_text(
            cofins,
            "pCOFINS",
            "0"
        ),

        "valorCOFINS": get_money(
            cofins,
            "vCOFINS"
        ),

        # ----------------------------------------------------
        # IPI
        # ----------------------------------------------------

        "cstIPI": get_text(
            ipi,
            "CST"
        ),

        "baseIPI": get_money(
            ipi,
            "vBC"
        ),

        "aliquotaIPI": get_text(
            ipi,
            "pIPI",
            "0"
        ),

        "valorIPI": get_money(
            ipi,
            "vIPI"
        ),

        # ----------------------------------------------------
        # ISSQN
        # ----------------------------------------------------

        "baseISSQN": get_money(
            issqn,
            "vBC"
        ),

        "aliquotaISSQN": get_text(
            issqn,
            "vAliq",
            "0"
        ),

        "valorISSQN": get_money(
            issqn,
            "vISSQN"
        ),

        # ----------------------------------------------------
        # IBS / CBS
        # ----------------------------------------------------

        "baseIBSCBS": get_money(
            ibscbs,
            "vBC"
        ),

        "valorIBS": get_money(
            ibscbs,
            "vIBS"
        ),

        "valorCBS": get_money(
            ibscbs,
            "vCBS"
        ),

        # Tributação aproximada
        "valorTributosAproximados": get_money(
            imposto,
            "vTotTrib"
        ),

        # Informações adicionais
        "informacaoAdicional": get_text(
            det,
            "infAdProd"
        )
    }


# ============================================================
# NORMALIZAR NF-e
# ============================================================

def normalize_nfe(root, filename):
    """
    Converte uma NF-e XML para nosso modelo interno.

    Retorna None quando o XML não contém uma NF-e.
    """

    inf_nfe = find_first(
        root,
        "infNFe"
    )

    if inf_nfe is None:
        return None

    # --------------------------------------------------------
    # PRINCIPAIS NÓS
    # --------------------------------------------------------

    ide = find_first(
        inf_nfe,
        "ide"
    )

    emit = find_first(
        inf_nfe,
        "emit"
    )

    dest = find_first(
        inf_nfe,
        "dest"
    )

    total = find_first(
        inf_nfe,
        "total"
    )

    icms_tot = find_first(
        total,
        "ICMSTot"
    )

    issqn_tot = find_first(
        total,
        "ISSQNtot"
    )

    # --------------------------------------------------------
    # PARTES
    # --------------------------------------------------------

    emitente = extract_party(
        emit,
        "enderEmit"
    )

    destinatario = extract_party(
        dest,
        "enderDest"
    )

    # --------------------------------------------------------
    # STATUS
    # --------------------------------------------------------

    status_data = extract_status(
        root
    )

    # --------------------------------------------------------
    # ITENS
    # --------------------------------------------------------

    itens = []

    for det in find_all(
        inf_nfe,
        "det"
    ):

        itens.append(
            normalize_item(det)
        )

    # --------------------------------------------------------
    # DATA
    # --------------------------------------------------------

    data_emissao = (
        get_text(
            ide,
            "dhEmi"
        )
        or get_text(
            ide,
            "dEmi"
        )
    )

    ano_emissao = None
    mes_emissao = None

    if (
        data_emissao
        and len(data_emissao) >= 7
    ):

        ano_emissao = data_emissao[0:4]
        mes_emissao = data_emissao[5:7]

    # --------------------------------------------------------
    # TIPO DE OPERAÇÃO
    # --------------------------------------------------------

    tp_nf = get_text(
        ide,
        "tpNF"
    )

    if tp_nf == "0":
        tipo_operacao = "ENTRADA"

    elif tp_nf == "1":
        tipo_operacao = "SAIDA"

    else:
        tipo_operacao = None

    # --------------------------------------------------------
    # RESULTADO
    # --------------------------------------------------------

    return {

        # ====================================================
        # CONTROLE
        # ====================================================

        "arquivo": filename,

        "chave": extract_nfe_key(
            inf_nfe
        ),

        # ====================================================
        # IDENTIFICAÇÃO
        # ====================================================

        "numero": get_text(
            ide,
            "nNF"
        ),

        "serie": get_text(
            ide,
            "serie"
        ),

        "modelo": get_text(
            ide,
            "mod"
        ),

        "naturezaOperacao": get_text(
            ide,
            "natOp"
        ),

        "tipoOperacao": tipo_operacao,

        "finalidade": get_text(
            ide,
            "finNFe"
        ),

        "destinoOperacao": get_text(
            ide,
            "idDest"
        ),

        # ====================================================
        # DATA
        # ====================================================

        "dataEmissao": data_emissao,

        "anoEmissao": ano_emissao,

        "mesEmissao": mes_emissao,

        # ====================================================
        # STATUS
        # ====================================================

        "status": status_data[
            "status"
        ],

        "cStat": status_data[
            "cStat"
        ],

        "motivoStatus": status_data[
            "motivoStatus"
        ],

        # ====================================================
        # EMITENTE
        # ====================================================

        "emitenteNome": (
            emitente["nome"]
            or emitente["fantasia"]
        ),

        "emitenteFantasia": emitente[
            "fantasia"
        ],

        "emitenteDocumento": emitente[
            "documento"
        ],

        "emitenteIE": emitente[
            "ie"
        ],

        "emitenteUF": emitente[
            "uf"
        ],

        "emitenteMunicipio": emitente[
            "municipio"
        ],

        "emitenteCodigoMunicipio": emitente[
            "codigoMunicipio"
        ],

        # ====================================================
        # DESTINATÁRIO
        # ====================================================

        "destinatarioNome": destinatario[
            "nome"
        ],

        "destinatarioDocumento": destinatario[
            "documento"
        ],

        "destinatarioUF": destinatario[
            "uf"
        ],

        "destinatarioMunicipio": destinatario[
            "municipio"
        ],

        "destinatarioCodigoMunicipio": destinatario[
            "codigoMunicipio"
        ],

        # ====================================================
        # TOTAIS DA NF-e
        # ====================================================

        "vNF": get_money(
            icms_tot,
            "vNF"
        ),

        "vProd": get_money(
            icms_tot,
            "vProd"
        ),

        "vDesc": get_money(
            icms_tot,
            "vDesc"
        ),

        "vFrete": get_money(
            icms_tot,
            "vFrete"
        ),

        "vSeg": get_money(
            icms_tot,
            "vSeg"
        ),

        "vOutro": get_money(
            icms_tot,
            "vOutro"
        ),

        "vTotTrib": get_money(
            icms_tot,
            "vTotTrib"
        ),

        # ====================================================
        # ICMS
        # ====================================================

        "vBC": get_money(
            icms_tot,
            "vBC"
        ),

        "vICMS": get_money(
            icms_tot,
            "vICMS"
        ),

        "vICMSDeson": get_money(
            icms_tot,
            "vICMSDeson"
        ),

        "vBCST": get_money(
            icms_tot,
            "vBCST"
        ),

        "vST": get_money(
            icms_tot,
            "vST"
        ),

        # ====================================================
        # FCP / DIFAL
        # ====================================================

        "vFCP": get_money(
            icms_tot,
            "vFCP"
        ),

        "vFCPST": get_money(
            icms_tot,
            "vFCPST"
        ),

        "vFCPUFDest": get_money(
            icms_tot,
            "vFCPUFDest"
        ),

        "vICMSUFDest": get_money(
            icms_tot,
            "vICMSUFDest"
        ),

        "vICMSUFRemet": get_money(
            icms_tot,
            "vICMSUFRemet"
        ),

        # ====================================================
        # IMPOSTOS FEDERAIS
        # ====================================================

        "vIPI": get_money(
            icms_tot,
            "vIPI"
        ),

        "vII": get_money(
            icms_tot,
            "vII"
        ),

        "vPIS": get_money(
            icms_tot,
            "vPIS"
        ),

        "vCOFINS": get_money(
            icms_tot,
            "vCOFINS"
        ),

        # ====================================================
        # ISSQN
        # ====================================================

        "vServ": get_money(
            issqn_tot,
            "vServ"
        ),

        "vBCISSQN": get_money(
            issqn_tot,
            "vBC"
        ),

        "vISSQN": get_money(
            issqn_tot,
            "vISSQN"
        ),

        # ====================================================
        # REFORMA TRIBUTÁRIA
        # ====================================================

        "vIBS": get_money(
            total,
            "vIBS"
        ),

        "vCBS": get_money(
            total,
            "vCBS"
        ),

        # ====================================================
        # ESTATÍSTICAS
        # ====================================================

        "quantidadeItens": len(
            itens
        ),

        # ====================================================
        # ITENS
        # ====================================================

        "itens": itens
    }


# ============================================================
# EVENTO DE CANCELAMENTO
# ============================================================

def extract_cancellation_event(root, filename):
    """
    Identifica eventos de cancelamento.

    tpEvento 110111 = Cancelamento da NF-e.
    """

    inf_evento = find_first(
        root,
        "infEvento"
    )

    if inf_evento is None:
        return None

    tipo_evento = get_text(
        inf_evento,
        "tpEvento"
    )

    descricao = get_text(
        root,
        "descEvento",
        ""
    )

    cancelamento = (
        tipo_evento == "110111"
        or "CANCELAMENTO"
        in descricao.upper()
    )

    if not cancelamento:
        return None

    return {

        "arquivo": filename,

        "chave": get_text(
            inf_evento,
            "chNFe"
        ),

        "tipoEvento": tipo_evento,

        "descricao": (
            descricao
            or "Cancelamento"
        ),

        "dataEvento": get_text(
            inf_evento,
            "dhEvento"
        )
    }