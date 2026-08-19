# ============================================================
# CATÁLOGO DE CAMPOS DO ANALISADOR
# ============================================================


NUMERIC_AGGREGATIONS = [
    "sum",
    "avg",
    "min",
    "max",
    "count",
    "countDistinct",
]

TEXT_AGGREGATIONS = [
    "count",
    "countDistinct",
]


def field(
    field_id,
    label,
    scope,
    field_type,
    category,
    groupable=True,
    filterable=True,
    aggregations=None,
):
    """
    Cria a definição padronizada de um campo.
    """

    if aggregations is None:

        if field_type in {
            "money",
            "decimal",
            "integer",
        }:
            aggregations = NUMERIC_AGGREGATIONS

        else:
            aggregations = TEXT_AGGREGATIONS

    return {
        "id": field_id,
        "label": label,
        "scope": scope,
        "type": field_type,
        "category": category,
        "groupable": groupable,
        "filterable": filterable,
        "aggregations": aggregations,
    }


# ============================================================
# CAMPOS DE NF-e
# ============================================================

NFE_FIELDS = [

    field(
        "chave",
        "Chave da NF-e",
        "nfe",
        "text",
        "Identificação",
        groupable=False,
    ),

    field(
        "numero",
        "Número da NF-e",
        "nfe",
        "text",
        "Identificação",
    ),

    field(
        "serie",
        "Série",
        "nfe",
        "text",
        "Identificação",
    ),

    field(
        "modelo",
        "Modelo",
        "nfe",
        "text",
        "Identificação",
    ),

    field(
        "naturezaOperacao",
        "Natureza da operação",
        "nfe",
        "text",
        "Operação",
    ),

    field(
        "tipoOperacao",
        "Tipo de operação",
        "nfe",
        "enum",
        "Operação",
    ),

    field(
        "status",
        "Status da NF-e",
        "nfe",
        "enum",
        "Operação",
    ),

    field(
        "dataEmissao",
        "Data de emissão",
        "nfe",
        "date",
        "Datas",
    ),

    field(
        "anoEmissao",
        "Ano de emissão",
        "nfe",
        "integer",
        "Datas",
    ),

    field(
        "mesEmissao",
        "Mês de emissão",
        "nfe",
        "integer",
        "Datas",
    ),

    # Emitente

    field(
        "emitenteNome",
        "Emitente",
        "nfe",
        "text",
        "Emitente",
    ),

    field(
        "emitenteDocumento",
        "CNPJ/CPF do emitente",
        "nfe",
        "document",
        "Emitente",
    ),

    field(
        "emitenteUF",
        "UF do emitente",
        "nfe",
        "text",
        "Emitente",
    ),

    field(
        "emitenteMunicipio",
        "Município do emitente",
        "nfe",
        "text",
        "Emitente",
    ),

    # Destinatário

    field(
        "destinatarioNome",
        "Destinatário",
        "nfe",
        "text",
        "Destinatário",
    ),

    field(
        "destinatarioDocumento",
        "CNPJ/CPF do destinatário",
        "nfe",
        "document",
        "Destinatário",
    ),

    field(
        "destinatarioUF",
        "UF do destinatário",
        "nfe",
        "text",
        "Destinatário",
    ),

    field(
        "destinatarioMunicipio",
        "Município do destinatário",
        "nfe",
        "text",
        "Destinatário",
    ),

    # Valores

    field(
        "vNF",
        "Valor total da NF-e",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "vProd",
        "Valor dos produtos",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "vDesc",
        "Descontos",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "vFrete",
        "Frete",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "vSeg",
        "Seguro",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "vOutro",
        "Outras despesas",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "vTotTrib",
        "Tributos aproximados",
        "nfe",
        "money",
        "Valores",
        groupable=False,
    ),

    # ICMS

    field(
        "vBC",
        "Base de ICMS",
        "nfe",
        "money",
        "ICMS",
        groupable=False,
    ),

    field(
        "vICMS",
        "Valor do ICMS",
        "nfe",
        "money",
        "ICMS",
        groupable=False,
    ),

    field(
        "vICMSDeson",
        "ICMS desonerado",
        "nfe",
        "money",
        "ICMS",
        groupable=False,
    ),

    field(
        "vBCST",
        "Base de ICMS ST",
        "nfe",
        "money",
        "ICMS ST",
        groupable=False,
    ),

    field(
        "vST",
        "Valor do ICMS ST",
        "nfe",
        "money",
        "ICMS ST",
        groupable=False,
    ),

    # FCP / DIFAL

    field(
        "vFCP",
        "Valor FCP",
        "nfe",
        "money",
        "FCP / DIFAL",
        groupable=False,
    ),

    field(
        "vFCPST",
        "Valor FCP ST",
        "nfe",
        "money",
        "FCP / DIFAL",
        groupable=False,
    ),

    field(
        "vFCPUFDest",
        "FCP da UF destino",
        "nfe",
        "money",
        "FCP / DIFAL",
        groupable=False,
    ),

    field(
        "vICMSUFDest",
        "ICMS da UF destino",
        "nfe",
        "money",
        "FCP / DIFAL",
        groupable=False,
    ),

    # Tributos federais

    field(
        "vIPI",
        "IPI",
        "nfe",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    field(
        "vII",
        "Imposto de Importação",
        "nfe",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    field(
        "vPIS",
        "PIS",
        "nfe",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    field(
        "vCOFINS",
        "COFINS",
        "nfe",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    # Serviços

    field(
        "vServ",
        "Valor dos serviços",
        "nfe",
        "money",
        "Serviços",
        groupable=False,
    ),

    field(
        "vISSQN",
        "ISSQN",
        "nfe",
        "money",
        "Serviços",
        groupable=False,
    ),

    # IBS / CBS

    field(
        "vIBS",
        "IBS",
        "nfe",
        "money",
        "Reforma tributária",
        groupable=False,
    ),

    field(
        "vCBS",
        "CBS",
        "nfe",
        "money",
        "Reforma tributária",
        groupable=False,
    ),

    field(
        "quantidadeItens",
        "Quantidade de itens",
        "nfe",
        "integer",
        "Estatísticas",
        groupable=False,
    ),
]


# ============================================================
# CAMPOS DE ITEM
# ============================================================

ITEM_FIELDS = [

    # Contexto da NF-e

    field(
        "nfeChave",
        "Chave da NF-e",
        "item",
        "text",
        "NF-e",
        groupable=False,
    ),

    field(
        "nfeNumero",
        "Número da NF-e",
        "item",
        "text",
        "NF-e",
    ),

    field(
        "nfeSerie",
        "Série da NF-e",
        "item",
        "text",
        "NF-e",
    ),

    field(
        "nfeNaturezaOperacao",
        "Natureza da operação",
        "item",
        "text",
        "NF-e",
    ),

    field(
        "nfeStatus",
        "Status da NF-e",
        "item",
        "enum",
        "NF-e",
    ),

    field(
        "nfeDataEmissao",
        "Data de emissão",
        "item",
        "date",
        "NF-e",
    ),

    field(
        "nfeAnoEmissao",
        "Ano de emissão",
        "item",
        "integer",
        "NF-e",
    ),

    field(
        "nfeMesEmissao",
        "Mês de emissão",
        "item",
        "integer",
        "NF-e",
    ),

    field(
        "emitenteNome",
        "Emitente",
        "item",
        "text",
        "NF-e",
    ),

    field(
        "emitenteDocumento",
        "Documento do emitente",
        "item",
        "document",
        "NF-e",
    ),

    field(
        "emitenteUF",
        "UF do emitente",
        "item",
        "text",
        "NF-e",
    ),

    field(
        "destinatarioNome",
        "Destinatário",
        "item",
        "text",
        "NF-e",
    ),

    field(
        "destinatarioDocumento",
        "Documento do destinatário",
        "item",
        "document",
        "NF-e",
    ),

    field(
        "destinatarioUF",
        "UF do destinatário",
        "item",
        "text",
        "NF-e",
    ),

    # Produto

    field(
        "codigoProduto",
        "Código do produto",
        "item",
        "text",
        "Produto",
    ),

    field(
        "descricaoProduto",
        "Descrição do produto",
        "item",
        "text",
        "Produto",
    ),

    field(
        "ncm",
        "NCM",
        "item",
        "text",
        "Produto",
    ),

    field(
        "cest",
        "CEST",
        "item",
        "text",
        "Produto",
    ),

    field(
        "cfop",
        "CFOP",
        "item",
        "text",
        "Tributação",
    ),

    field(
        "cstCsosn",
        "CST / CSOSN",
        "item",
        "text",
        "Tributação",
    ),

    field(
        "unidade",
        "Unidade",
        "item",
        "text",
        "Produto",
    ),

    field(
        "quantidade",
        "Quantidade",
        "item",
        "decimal",
        "Valores",
        groupable=False,
    ),

    field(
        "valorUnitario",
        "Valor unitário",
        "item",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "valorProduto",
        "Valor do produto",
        "item",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "valorDesconto",
        "Desconto",
        "item",
        "money",
        "Valores",
        groupable=False,
    ),

    field(
        "valorFrete",
        "Frete",
        "item",
        "money",
        "Valores",
        groupable=False,
    ),

    # ICMS

    field(
        "baseICMS",
        "Base de ICMS",
        "item",
        "money",
        "ICMS",
        groupable=False,
    ),

    field(
        "aliquotaICMS",
        "Alíquota de ICMS",
        "item",
        "decimal",
        "ICMS",
        groupable=False,
    ),

    field(
        "valorICMS",
        "Valor do ICMS",
        "item",
        "money",
        "ICMS",
        groupable=False,
    ),

    field(
        "valorICMSDesonerado",
        "ICMS desonerado",
        "item",
        "money",
        "ICMS",
        groupable=False,
    ),

    field(
        "baseICMSST",
        "Base ICMS ST",
        "item",
        "money",
        "ICMS ST",
        groupable=False,
    ),

    field(
        "valorICMSST",
        "ICMS ST",
        "item",
        "money",
        "ICMS ST",
        groupable=False,
    ),

    field(
        "valorFCP",
        "FCP",
        "item",
        "money",
        "FCP",
        groupable=False,
    ),

    field(
        "valorFCPST",
        "FCP ST",
        "item",
        "money",
        "FCP",
        groupable=False,
    ),

    # PIS / COFINS / IPI

    field(
        "valorPIS",
        "PIS",
        "item",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    field(
        "valorCOFINS",
        "COFINS",
        "item",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    field(
        "valorIPI",
        "IPI",
        "item",
        "money",
        "Tributos federais",
        groupable=False,
    ),

    # Reforma tributária

    field(
        "valorIBS",
        "IBS",
        "item",
        "money",
        "Reforma tributária",
        groupable=False,
    ),

    field(
        "valorCBS",
        "CBS",
        "item",
        "money",
        "Reforma tributária",
        groupable=False,
    ),
]


FIELD_INDEX = {

    "nfe": {
        item["id"]: item
        for item in NFE_FIELDS
    },

    "item": {
        item["id"]: item
        for item in ITEM_FIELDS
    },
}


def get_field(scope, field_id):
    """
    Retorna metadados de um campo.
    """

    return FIELD_INDEX.get(
        scope,
        {}
    ).get(
        field_id
    )


def get_catalog():
    """
    Catálogo completo consumido futuramente pelo React.
    """

    return {

        "scopes": [

            {
                "id": "nfe",
                "label": "NF-e",
                "description": (
                    "Cada registro representa uma NF-e."
                ),
            },

            {
                "id": "item",
                "label": "Itens",
                "description": (
                    "Cada registro representa um item de produto da NF-e."
                ),
            },
        ],

        "operators": {

            "text": [
                "equals",
                "notEquals",
                "contains",
                "notContains",
                "startsWith",
                "endsWith",
                "in",
                "notIn",
                "isEmpty",
                "isNotEmpty",
            ],

            "number": [
                "equals",
                "notEquals",
                "gt",
                "gte",
                "lt",
                "lte",
                "between",
                "in",
                "notIn",
                "isEmpty",
                "isNotEmpty",
            ],

            "date": [
                "equals",
                "before",
                "after",
                "between",
                "isEmpty",
                "isNotEmpty",
            ],
        },

        "fields": (
            NFE_FIELDS
            + ITEM_FIELDS
        )
    }