import zipfile

from defusedxml import ElementTree as ET

from app.nfe_normalizer import (
    extract_cancellation_event,
    normalize_nfe,
)


# ============================================================
# EXCEÇÃO CONTROLADA
# ============================================================

class BatchInspectionError(Exception):
    pass


# ============================================================
# PROCESSAR ZIP
# ============================================================

def parse_nfe_zip(
    zip_stream,
    max_xml_files=2000,
    max_uncompressed_bytes=250 * 1024 * 1024,
    max_single_xml_bytes=10 * 1024 * 1024,
):
    """
    Abre e processa todas as NF-es do ZIP.

    Esta função é a base do futuro motor de análise.

    Retorna as NF-es normalizadas completas.
    """

    zip_stream.seek(0)

    # ========================================================
    # VALIDAR ZIP
    # ========================================================

    if not zipfile.is_zipfile(
        zip_stream
    ):

        raise BatchInspectionError(
            "O arquivo enviado não é um ZIP válido."
        )

    zip_stream.seek(0)

    try:

        with zipfile.ZipFile(
            zip_stream,
            "r"
        ) as zip_file:

            # =================================================
            # LISTAR ARQUIVOS
            # =================================================

            all_files = [

                info

                for info
                in zip_file.infolist()

                if not info.is_dir()
            ]

            xml_files = [

                info

                for info
                in all_files

                if info.filename
                .lower()
                .endswith(".xml")
            ]

            # =================================================
            # VALIDAR QUANTIDADE
            # =================================================

            if not xml_files:

                raise BatchInspectionError(
                    "Nenhum arquivo XML foi encontrado dentro do ZIP."
                )

            if len(xml_files) > max_xml_files:

                raise BatchInspectionError(
                    f"O ZIP contém {len(xml_files)} arquivos XML. "
                    f"O limite permitido é {max_xml_files}."
                )

            # =================================================
            # TAMANHO DESCOMPACTADO
            # =================================================

            total_uncompressed = sum(

                info.file_size

                for info
                in xml_files
            )

            if (
                total_uncompressed
                > max_uncompressed_bytes
            ):

                limit_mb = (
                    max_uncompressed_bytes
                    / 1024
                    / 1024
                )

                raise BatchInspectionError(
                    "O conteúdo descompactado ultrapassa "
                    f"o limite de {limit_mb:.0f} MB."
                )

            # =================================================
            # RESULTADOS
            # =================================================

            nfes_by_key = {}

            nfes_without_key = []

            duplicates = []

            cancellations = []

            cancelled_keys = set()

            errors = []

            other_xmls = []

            valid_xml_count = 0

            nfe_xml_count = 0

            # =================================================
            # PROCESSAR CADA XML
            # =================================================

            for xml_info in xml_files:

                filename = xml_info.filename

                try:

                    # -----------------------------------------
                    # XML GRANDE DEMAIS
                    # -----------------------------------------

                    if (
                        xml_info.file_size
                        > max_single_xml_bytes
                    ):

                        raise ValueError(
                            "Arquivo XML excede o tamanho "
                            "máximo individual permitido."
                        )

                    # -----------------------------------------
                    # ZIP CRIPTOGRAFADO
                    # -----------------------------------------

                    if (
                        xml_info.flag_bits
                        & 0x1
                    ):

                        raise ValueError(
                            "Arquivo XML criptografado "
                            "não é suportado."
                        )

                    # -----------------------------------------
                    # LER XML
                    # -----------------------------------------

                    with zip_file.open(
                        xml_info
                    ) as xml_file:

                        xml_content = (
                            xml_file.read()
                        )

                    # -----------------------------------------
                    # PARSE SEGURO
                    # -----------------------------------------

                    root = ET.fromstring(
                        xml_content
                    )

                    valid_xml_count += 1

                    # =========================================
                    # EVENTO DE CANCELAMENTO
                    # =========================================

                    cancellation = (
                        extract_cancellation_event(
                            root,
                            filename
                        )
                    )

                    if cancellation is not None:

                        cancellations.append(
                            cancellation
                        )

                        key = cancellation.get(
                            "chave"
                        )

                        if key:

                            cancelled_keys.add(
                                key
                            )

                        continue

                    # =========================================
                    # NF-e
                    # =========================================

                    nfe = normalize_nfe(
                        root,
                        filename
                    )

                    if nfe is not None:

                        nfe_xml_count += 1

                        key = nfe.get(
                            "chave"
                        )

                        # -------------------------------------
                        # NF-e SEM CHAVE
                        # -------------------------------------

                        if not key:

                            nfes_without_key.append(
                                nfe
                            )

                            errors.append({

                                "arquivo": filename,

                                "erro": (
                                    "NF-e encontrada, porém "
                                    "a chave de acesso não pôde "
                                    "ser identificada."
                                )
                            })

                            continue

                        # -------------------------------------
                        # DUPLICIDADE
                        # -------------------------------------

                        if key in nfes_by_key:

                            duplicates.append({

                                "arquivo": filename,

                                "chave": key,

                                "arquivoOriginal":
                                    nfes_by_key[
                                        key
                                    ][
                                        "arquivo"
                                    ]
                            })

                            continue

                        # -------------------------------------
                        # NF-e ÚNICA
                        # -------------------------------------

                        nfes_by_key[
                            key
                        ] = nfe

                        continue

                    # =========================================
                    # OUTRO XML
                    # =========================================

                    other_xmls.append(
                        filename
                    )

                except Exception as error:

                    errors.append({

                        "arquivo": filename,

                        "erro": str(
                            error
                        )
                    })

            # =================================================
            # LISTA FINAL DE NF-es
            # =================================================

            nfes = list(
                nfes_by_key.values()
            )

            # =================================================
            # APLICAR CANCELAMENTOS
            # =================================================

            #
            # O evento pode aparecer antes OU depois da NF-e
            # dentro do ZIP.
            #
            # Por isso fazemos isso depois de ler todo o lote.
            #

            for nfe in nfes:

                key = nfe.get(
                    "chave"
                )

                if key in cancelled_keys:

                    nfe[
                        "status"
                    ] = "CANCELADA"

                    nfe[
                        "canceladaPorEvento"
                    ] = True

                else:

                    nfe[
                        "canceladaPorEvento"
                    ] = False

            # =================================================
            # CONTADORES DE STATUS
            # =================================================

            status_counts = {

                "AUTORIZADA": 0,

                "CANCELADA": 0,

                "DENEGADA": 0,

                "REJEITADA": 0,

                "PENDENTE": 0
            }

            for nfe in nfes:

                status = nfe.get(
                    "status"
                )

                if status in status_counts:

                    status_counts[
                        status
                    ] += 1

            # =================================================
            # RESULTADO INTERNO
            # =================================================

            return {

                "metadata": {

                    "arquivosNoZip":
                        len(all_files),

                    "arquivosXml":
                        len(xml_files),

                    "xmlsValidos":
                        valid_xml_count,

                    "xmlsNfe":
                        nfe_xml_count,

                    "nfesUnicas":
                        len(nfes),

                    "nfesDuplicadas":
                        len(duplicates),

                    "nfesSemChave":
                        len(nfes_without_key),

                    "eventosCancelamento":
                        len(cancellations),

                    "chavesCanceladasIdentificadas":
                        len(cancelled_keys),

                    "outrosXmls":
                        len(other_xmls),

                    "erros":
                        len(errors),

                    "tamanhoXmlDescompactadoBytes":
                        total_uncompressed,

                    "status":
                        status_counts
                },

                # NF-es completas.
                # O futuro query engine trabalhará aqui.
                "nfes": nfes,

                "duplicates": duplicates,

                "cancellations": cancellations,

                "errors": errors,

                "otherXmls": other_xmls
            }

    except zipfile.BadZipFile:

        raise BatchInspectionError(
            "Não foi possível abrir o arquivo ZIP."
        )


# ============================================================
# RESUMO DE UMA NF-e
# ============================================================

def create_nfe_sample(nfe):
    """
    Gera uma versão pequena da NF-e para o endpoint de inspeção.

    Não devolvemos todos os itens de todas as NF-es durante
    uma simples inspeção.
    """

    return {

        "arquivo": nfe.get(
            "arquivo"
        ),

        "chave": nfe.get(
            "chave"
        ),

        "numero": nfe.get(
            "numero"
        ),

        "serie": nfe.get(
            "serie"
        ),

        "modelo": nfe.get(
            "modelo"
        ),

        "dataEmissao": nfe.get(
            "dataEmissao"
        ),

        "naturezaOperacao": nfe.get(
            "naturezaOperacao"
        ),

        "status": nfe.get(
            "status"
        ),

        "emitenteNome": nfe.get(
            "emitenteNome"
        ),

        "emitenteUF": nfe.get(
            "emitenteUF"
        ),

        "destinatarioNome": nfe.get(
            "destinatarioNome"
        ),

        "destinatarioUF": nfe.get(
            "destinatarioUF"
        ),

        "vNF": nfe.get(
            "vNF"
        ),

        "quantidadeItens": nfe.get(
            "quantidadeItens"
        )
    }


# ============================================================
# ENDPOINT DE INSPEÇÃO
# ============================================================

def inspect_nfe_zip(
    zip_stream,
    max_xml_files=2000,
    max_uncompressed_bytes=250 * 1024 * 1024,
    max_single_xml_bytes=10 * 1024 * 1024,
):
    """
    Versão resumida usada pelo endpoint /batch/inspect.
    """

    parsed = parse_nfe_zip(

        zip_stream=zip_stream,

        max_xml_files=max_xml_files,

        max_uncompressed_bytes=(
            max_uncompressed_bytes
        ),

        max_single_xml_bytes=(
            max_single_xml_bytes
        )
    )

    nfes = parsed[
        "nfes"
    ]

    # Apenas algumas notas de exemplo.
    samples = [

        create_nfe_sample(nfe)

        for nfe
        in nfes[:10]
    ]

    return {

        "summary": parsed[
            "metadata"
        ],

        "samples": samples,

        # Limitamos essas listas para evitar respostas enormes
        # durante a inspeção.
        "duplicates": parsed[
            "duplicates"
        ][:100],

        "cancellations": parsed[
            "cancellations"
        ][:100],

        "errors": parsed[
            "errors"
        ][:100]
    }