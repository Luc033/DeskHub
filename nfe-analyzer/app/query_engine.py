from decimal import (
    Decimal,
    InvalidOperation,
)

from functools import cmp_to_key

from app.catalog import get_field


# ============================================================
# EXCEÇÃO
# ============================================================

class QueryEngineError(Exception):
    pass


# ============================================================
# UTILITÁRIOS
# ============================================================

def is_empty(value):

    return (
        value is None
        or value == ""
    )


def to_decimal(value):

    if is_empty(value):
        return None

    try:

        return Decimal(
            str(value)
        )

    except (
        InvalidOperation,
        ValueError,
        TypeError
    ):

        raise QueryEngineError(
            f"Valor numérico inválido: {value}"
        )


def normalize_text(value):

    if value is None:
        return ""

    return str(
        value
    ).strip().casefold()


def metric_alias(metric):

    if metric.alias:
        return metric.alias

    return (
        f"{metric.aggregation}_"
        f"{metric.field}"
    )


# ============================================================
# CRIAR REGISTROS DE ITEM
# ============================================================

def create_item_record(
    nfe,
    item
):

    """
    Combina contexto da NF-e com dados do item.
    """

    record = dict(
        item
    )

    record.update({

        "nfeChave":
            nfe.get("chave"),

        "nfeNumero":
            nfe.get("numero"),

        "nfeSerie":
            nfe.get("serie"),

        "nfeNaturezaOperacao":
            nfe.get(
                "naturezaOperacao"
            ),

        "nfeStatus":
            nfe.get("status"),

        "nfeDataEmissao":
            nfe.get(
                "dataEmissao"
            ),

        "nfeAnoEmissao":
            nfe.get(
                "anoEmissao"
            ),

        "nfeMesEmissao":
            nfe.get(
                "mesEmissao"
            ),

        "emitenteNome":
            nfe.get(
                "emitenteNome"
            ),

        "emitenteDocumento":
            nfe.get(
                "emitenteDocumento"
            ),

        "emitenteUF":
            nfe.get(
                "emitenteUF"
            ),

        "destinatarioNome":
            nfe.get(
                "destinatarioNome"
            ),

        "destinatarioDocumento":
            nfe.get(
                "destinatarioDocumento"
            ),

        "destinatarioUF":
            nfe.get(
                "destinatarioUF"
            ),
    })

    return record


# ============================================================
# CONSTRUIR DATASET
# ============================================================

def build_records(
    nfes,
    scope,
    include_cancelled
):

    records = []

    excluded_cancelled_nfes = 0

    excluded_cancelled_records = 0


    for nfe in nfes:

        cancelled = (
            nfe.get("status")
            == "CANCELADA"
        )

        if not cancelled and nfe.get("status") != "AUTORIZADA":
            continue

        if (
            cancelled
            and not include_cancelled
        ):

            excluded_cancelled_nfes += 1

            if scope == "item":

                excluded_cancelled_records += len(
                    nfe.get(
                        "itens",
                        []
                    )
                )

            else:

                excluded_cancelled_records += 1

            continue


        # ====================================================
        # ESCOPO NF-e
        # ====================================================

        if scope == "nfe":

            records.append(
                nfe
            )

            continue


        # ====================================================
        # ESCOPO ITEM
        # ====================================================

        if scope == "item":

            for item in nfe.get(
                "itens",
                []
            ):

                records.append(
                    create_item_record(
                        nfe,
                        item
                    )
                )

            continue


    return {
        "records": records,

        "excludedCancelledNfes":
            excluded_cancelled_nfes,

        "excludedCancelledRecords":
            excluded_cancelled_records,
    }


# ============================================================
# VALIDAÇÃO DO CAMPO
# ============================================================

def require_field(
    scope,
    field_id
):

    metadata = get_field(
        scope,
        field_id
    )

    if metadata is None:

        raise QueryEngineError(
            f"O campo '{field_id}' "
            f"não existe no escopo '{scope}'."
        )

    return metadata


# ============================================================
# FILTROS
# ============================================================

def compare_numeric(
    record_value,
    operator,
    expected
):

    value = to_decimal(
        record_value
    )

    if value is None:

        return False


    if operator in {
        "in",
        "notIn"
    }:

        if not isinstance(
            expected,
            list
        ):

            raise QueryEngineError(
                f"O operador '{operator}' "
                "exige uma lista de valores."
            )

        expected_values = [
            to_decimal(item)
            for item in expected
        ]

        found = (
            value
            in expected_values
        )

        return (
            found
            if operator == "in"
            else not found
        )


    if operator == "between":

        if (
            not isinstance(
                expected,
                list
            )
            or len(expected) != 2
        ):

            raise QueryEngineError(
                "O operador 'between' "
                "exige exatamente dois valores."
            )

        minimum = to_decimal(
            expected[0]
        )

        maximum = to_decimal(
            expected[1]
        )

        return (
            minimum
            <= value
            <= maximum
        )


    expected_decimal = to_decimal(
        expected
    )


    if operator == "equals":
        return value == expected_decimal

    if operator == "notEquals":
        return value != expected_decimal

    if operator == "gt":
        return value > expected_decimal

    if operator == "gte":
        return value >= expected_decimal

    if operator == "lt":
        return value < expected_decimal

    if operator == "lte":
        return value <= expected_decimal


    raise QueryEngineError(
        f"Operador numérico inválido: {operator}"
    )


def compare_date(
    record_value,
    operator,
    expected
):

    """
    Comparação no nível de data.

    dataEmissao pode vir como:
    2026-08-18T10:30:00-03:00

    Para filtros do usuário trabalharemos inicialmente com:
    2026-08-18
    """

    if is_empty(
        record_value
    ):
        return False

    value = str(
        record_value
    )[:10]


    if operator == "between":

        if (
            not isinstance(
                expected,
                list
            )
            or len(expected) != 2
        ):

            raise QueryEngineError(
                "O filtro de data 'between' "
                "exige duas datas."
            )

        return (
            str(expected[0])[:10]
            <= value
            <= str(expected[1])[:10]
        )


    expected_value = str(
        expected
    )[:10]


    if operator == "equals":
        return value == expected_value

    if operator == "before":
        return value < expected_value

    if operator == "after":
        return value > expected_value


    raise QueryEngineError(
        f"Operador de data inválido: {operator}"
    )


def compare_text(
    record_value,
    operator,
    expected
):

    value = normalize_text(
        record_value
    )


    if operator in {
        "in",
        "notIn"
    }:

        if not isinstance(
            expected,
            list
        ):

            raise QueryEngineError(
                f"O operador '{operator}' "
                "exige uma lista."
            )

        expected_values = [
            normalize_text(item)
            for item in expected
        ]

        found = (
            value
            in expected_values
        )

        return (
            found
            if operator == "in"
            else not found
        )


    expected_value = normalize_text(
        expected
    )


    if operator == "equals":
        return value == expected_value

    if operator == "notEquals":
        return value != expected_value

    if operator == "contains":
        return expected_value in value

    if operator == "notContains":
        return expected_value not in value

    if operator == "startsWith":
        return value.startswith(
            expected_value
        )

    if operator == "endsWith":
        return value.endswith(
            expected_value
        )


    raise QueryEngineError(
        f"Operador textual inválido: {operator}"
    )


def record_matches_filter(
    record,
    filter_spec,
    scope
):

    metadata = require_field(
        scope,
        filter_spec.field
    )

    if not metadata[
        "filterable"
    ]:

        raise QueryEngineError(
            f"O campo '{filter_spec.field}' "
            "não pode ser filtrado."
        )


    value = record.get(
        filter_spec.field
    )

    operator = (
        filter_spec.operator
    )


    # ========================================================
    # VAZIO / NÃO VAZIO
    # ========================================================

    if operator == "isEmpty":

        return is_empty(
            value
        )


    if operator == "isNotEmpty":

        return not is_empty(
            value
        )


    field_type = metadata[
        "type"
    ]


    # ========================================================
    # NÚMERO
    # ========================================================

    if field_type in {
        "money",
        "decimal",
        "integer",
    }:

        return compare_numeric(
            value,
            operator,
            filter_spec.value
        )


    # ========================================================
    # DATA
    # ========================================================

    if field_type == "date":

        return compare_date(
            value,
            operator,
            filter_spec.value
        )


    # ========================================================
    # TEXTO
    # ========================================================

    return compare_text(
        value,
        operator,
        filter_spec.value
    )


def apply_filters(
    records,
    filters,
    scope
):

    if not filters:
        return records


    filtered = []


    for record in records:

        matched = True

        for filter_spec in filters:

            if not record_matches_filter(
                record,
                filter_spec,
                scope
            ):

                matched = False
                break


        if matched:

            filtered.append(
                record
            )


    return filtered


# ============================================================
# MÉTRICAS
# ============================================================

def calculate_metric(
    records,
    metric,
    scope
):

    metadata = require_field(
        scope,
        metric.field
    )


    if (
        metric.aggregation
        not in metadata[
            "aggregations"
        ]
    ):

        raise QueryEngineError(
            f"A agregação "
            f"'{metric.aggregation}' "
            f"não é permitida para "
            f"'{metric.field}'."
        )


    values = [

        record.get(
            metric.field
        )

        for record in records

        if not is_empty(
            record.get(
                metric.field
            )
        )
    ]


    # ========================================================
    # COUNT
    # ========================================================

    if metric.aggregation == "count":

        return len(
            values
        )


    # ========================================================
    # COUNT DISTINCT
    # ========================================================

    if (
        metric.aggregation
        == "countDistinct"
    ):

        normalized = {
            str(value)
            for value in values
        }

        return len(
            normalized
        )


    # ========================================================
    # MÉTRICAS NUMÉRICAS
    # ========================================================

    decimal_values = [

        to_decimal(value)

        for value in values
    ]


    if not decimal_values:

        return Decimal("0")


    if metric.aggregation == "sum":

        return sum(
            decimal_values,
            Decimal("0")
        )


    if metric.aggregation == "avg":

        return (
            sum(
                decimal_values,
                Decimal("0")
            )
            /
            Decimal(
                len(decimal_values)
            )
        )


    if metric.aggregation == "min":

        return min(
            decimal_values
        )


    if metric.aggregation == "max":

        return max(
            decimal_values
        )


    raise QueryEngineError(
        f"Agregação desconhecida: "
        f"{metric.aggregation}"
    )


# ============================================================
# AGRUPAMENTO
# ============================================================

def group_records(
    records,
    group_by
):

    if not group_by:

        return {
            tuple(): records
        }


    groups = {}


    for record in records:

        key = tuple(

            record.get(
                field_id
            )

            for field_id
            in group_by
        )


        if key not in groups:

            groups[
                key
            ] = []


        groups[
            key
        ].append(
            record
        )


    return groups


# ============================================================
# ORDENAÇÃO
# ============================================================

def compare_values(
    value_a,
    value_b
):

    if (
        value_a is None
        and value_b is None
    ):
        return 0

    if value_a is None:
        return 1

    if value_b is None:
        return -1


    if isinstance(
        value_a,
        str
    ):

        value_a = (
            value_a.casefold()
        )

    if isinstance(
        value_b,
        str
    ):

        value_b = (
            value_b.casefold()
        )


    if value_a < value_b:
        return -1

    if value_a > value_b:
        return 1

    return 0


def sort_rows(
    rows,
    sort_specs,
    valid_fields
):

    if not sort_specs:
        return rows


    for spec in sort_specs:

        if (
            spec.field
            not in valid_fields
        ):

            raise QueryEngineError(
                f"O campo de ordenação "
                f"'{spec.field}' "
                "não existe no resultado."
            )


    def comparator(
        row_a,
        row_b
    ):

        for spec in sort_specs:

            result = compare_values(

                row_a.get(
                    spec.field
                ),

                row_b.get(
                    spec.field
                )
            )


            if (
                spec.direction
                == "desc"
            ):

                result *= -1


            if result != 0:

                return result


        return 0


    return sorted(
        rows,
        key=cmp_to_key(
            comparator
        )
    )


# ============================================================
# SERIALIZAÇÃO
# ============================================================

def decimal_to_string(
    value,
    field_type
):

    if field_type == "money":

        return format(
            value.quantize(
                Decimal("0.01")
            ),
            "f"
        )


    text = format(
        value,
        "f"
    )

    if "." in text:

        text = text.rstrip(
            "0"
        ).rstrip(
            "."
        )

    return (
        text
        if text
        else "0"
    )


def serialize_rows(
    rows,
    metric_types
):

    result = []


    for row in rows:

        serialized = {}


        for key, value in row.items():

            if isinstance(
                value,
                Decimal
            ):

                serialized[
                    key
                ] = decimal_to_string(

                    value,

                    metric_types.get(
                        key,
                        "decimal"
                    )
                )

            else:

                serialized[
                    key
                ] = value


        result.append(
            serialized
        )


    return result


# ============================================================
# LABELS DE AGREGAÇÃO
# ============================================================

AGGREGATION_LABELS = {

    "sum": "Soma",

    "avg": "Média",

    "min": "Mínimo",

    "max": "Máximo",

    "count": "Quantidade",

    "countDistinct":
        "Quantidade distinta",
}


# ============================================================
# EXECUTAR ANÁLISE
# ============================================================

def run_analysis(
    nfes,
    config
):

    scope = config.scope


    # ========================================================
    # VALIDAR GROUP BY
    # ========================================================

    for field_id in config.groupBy:

        metadata = require_field(
            scope,
            field_id
        )

        if not metadata[
            "groupable"
        ]:

            raise QueryEngineError(
                f"O campo '{field_id}' "
                "não pode ser usado para agrupamento."
            )


    # ========================================================
    # VALIDAR MÉTRICAS E ALIASES
    # ========================================================

    metric_aliases = set()

    metric_types = {}


    for metric in config.metrics:

        metadata = require_field(
            scope,
            metric.field
        )

        alias = metric_alias(
            metric
        )


        if alias in metric_aliases:

            raise QueryEngineError(
                f"A métrica '{alias}' "
                "foi informada mais de uma vez."
            )


        if alias in config.groupBy:

            raise QueryEngineError(
                f"O alias '{alias}' "
                "conflita com um campo de agrupamento."
            )


        metric_aliases.add(
            alias
        )


        if metric.aggregation in {
            "count",
            "countDistinct"
        }:

            metric_types[
                alias
            ] = "integer"

        else:

            metric_types[
                alias
            ] = metadata[
                "type"
            ]


    # ========================================================
    # DATASET
    # ========================================================

    dataset = build_records(

        nfes=nfes,

        scope=scope,

        include_cancelled=(
            config.includeCancelled
        )
    )


    records = dataset[
        "records"
    ]


    source_count = len(
        records
    )


    # ========================================================
    # FILTROS
    # ========================================================

    filtered_records = apply_filters(

        records=records,

        filters=config.filters,

        scope=scope
    )


    # ========================================================
    # AGRUPAMENTO
    # ========================================================

    groups = group_records(

        filtered_records,

        config.groupBy
    )


    # ========================================================
    # CONSTRUIR RESULTADO
    # ========================================================

    rows = []


    for group_key, group_items in groups.items():

        row = {}


        # Campos agrupados

        for index, field_id in enumerate(
            config.groupBy
        ):

            row[
                field_id
            ] = group_key[
                index
            ]


        # Métricas

        for metric in config.metrics:

            alias = metric_alias(
                metric
            )

            row[
                alias
            ] = calculate_metric(

                group_items,

                metric,

                scope
            )


        rows.append(
            row
        )


    # ========================================================
    # COLUNAS
    # ========================================================

    columns = []


    for field_id in config.groupBy:

        metadata = require_field(
            scope,
            field_id
        )

        columns.append({

            "id": field_id,

            "label": metadata[
                "label"
            ],

            "type": metadata[
                "type"
            ],

            "kind": "group",
        })


    for metric in config.metrics:

        metadata = require_field(
            scope,
            metric.field
        )

        alias = metric_alias(
            metric
        )

        aggregation_label = (
            AGGREGATION_LABELS[
                metric.aggregation
            ]
        )


        columns.append({

            "id": alias,

            "label": (
                f"{aggregation_label} · "
                f"{metadata['label']}"
            ),

            "type": metric_types[
                alias
            ],

            "kind": "metric",

            "field": metric.field,

            "aggregation":
                metric.aggregation,
        })


    # ========================================================
    # ORDENAR
    # ========================================================

    valid_sort_fields = {

        column[
            "id"
        ]

        for column in columns
    }


    rows = sort_rows(

        rows,

        config.sort,

        valid_sort_fields
    )


    # ========================================================
    # SERIALIZAR DECIMAIS
    # ========================================================

    serialized_rows = serialize_rows(

        rows,

        metric_types
    )


    # ========================================================
    # RESULTADO
    # ========================================================

    return {

        "scope": scope,

        "includeCancelled":
            config.includeCancelled,

        "summary": {

            "sourceRecords":
                source_count,

            "filteredRecords":
                len(
                    filtered_records
                ),

            "groups":
                len(
                    serialized_rows
                ),

            "excludedCancelledNfes":
                dataset[
                    "excludedCancelledNfes"
                ],

            "excludedCancelledRecords":
                dataset[
                    "excludedCancelledRecords"
                ],
        },

        "columns": columns,

        "rows": serialized_rows,
    }