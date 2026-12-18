import zipfile

from defusedxml import ElementTree as ET

from app.nfe_normalizer import (
    extract_cancellation_event,
    normalize_nfe,
)


# ============================================================
# EXCEÇÕES CONTROLADAS
# ============================================================

class BatchInspectionError(Exception):
    pass


class SingleNfeParseError(Exception):
    pass


class NotNfeDocumentError(SingleNfeParseError):
    """XML válido, mas que não representa NF-e nem evento de cancelamento."""
    pass


# ============================================================
# XML INDIVIDUAL
# ============================================================

def parse_single_nfe(xml_content, filename="nfe.xml"):
    """
    Processa um único XML.

    Retorna:
    {
        "documentType": "NFE",
        "nfe": {...}
    }

    ou:

    {
        "documentType": "CANCELLATION",
        "cancellation": {...}
    }
    """

    if not xml_content:
        raise SingleNfeParseError(
            "O arquivo XML está vazio."
        )

    try:
        root = ET.fromstring(xml_content)
    except Exception as error:
        raise SingleNfeParseError(
            "O arquivo XML está malformado ou não pôde ser interpretado."
        ) from error

    cancellation = extract_cancellation_event(
        root,
        filename,
    )

    if cancellation is not None:
        return {
            "documentType": "CANCELLATION",
            "cancellation": cancellation,
        }

    nfe = normalize_nfe(
        root,
        filename,
    )

    if nfe is None:
        raise NotNfeDocumentError(
            "O XML informado não contém uma NF-e reconhecida."
        )

    return {
        "documentType": "NFE",
        "nfe": nfe,
    }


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
    Mantém o comportamento do analisador em lote.
    """

    zip_stream.seek(0)

    if not zipfile.is_zipfile(zip_stream):
        raise BatchInspectionError(
            "O arquivo enviado não é um ZIP válido."
        )

    zip_stream.seek(0)

    try:
        with zipfile.ZipFile(zip_stream, "r") as zip_file:
            all_files = [
                info
                for info in zip_file.infolist()
                if not info.is_dir()
            ]

            xml_files = [
                info
                for info in all_files
                if info.filename.lower().endswith(".xml")
            ]

            if not xml_files:
                raise BatchInspectionError(
                    "Nenhum arquivo XML foi encontrado dentro do ZIP."
                )

            if len(xml_files) > max_xml_files:
                raise BatchInspectionError(
                    f"O ZIP contém {len(xml_files)} arquivos XML. "
                    f"O limite permitido é {max_xml_files}."
                )

            total_uncompressed = sum(
                info.file_size
                for info in xml_files
            )

            if total_uncompressed > max_uncompressed_bytes:
                limit_mb = (
                    max_uncompressed_bytes
                    / 1024
                    / 1024
                )

                raise BatchInspectionError(
                    "O conteúdo descompactado ultrapassa "
                    f"o limite de {limit_mb:.0f} MB."
                )

            nfes_by_key = {}
            nfes_without_key = []
            duplicates = []
            cancellations = []
            cancelled_keys = set()
            errors = []
            other_xmls = []

            valid_xml_count = 0
            nfe_xml_count = 0

            for xml_info in xml_files:
                filename = xml_info.filename

                try:
                    if xml_info.file_size > max_single_xml_bytes:
                        raise ValueError(
                            "Arquivo XML excede o tamanho máximo "
                            "individual permitido."
                        )

                    if xml_info.flag_bits & 0x1:
                        raise ValueError(
                            "Arquivo XML criptografado não é suportado."
                        )

                    with zip_file.open(xml_info) as xml_file:
                        xml_content = xml_file.read(max_single_xml_bytes + 1)
                        if len(xml_content) > max_single_xml_bytes:
                            raise ValueError("XML excede o limite individual.")

                    try:
                        parsed = parse_single_nfe(
                            xml_content,
                            filename,
                        )
                    except NotNfeDocumentError:
                        # XML é bem-formado, apenas não é NF-e/evento.
                        valid_xml_count += 1
                        other_xmls.append(filename)
                        continue
                    except SingleNfeParseError as error:
                        errors.append({
                            "arquivo": filename,
                            "erro": str(error),
                        })
                        continue

                    valid_xml_count += 1

                    if parsed["documentType"] == "CANCELLATION":
                        cancellation = parsed["cancellation"]
                        cancellations.append(cancellation)

                        key = cancellation.get("chave")
                        if key:
                            cancelled_keys.add(key)

                        continue

                    nfe = parsed["nfe"]
                    nfe_xml_count += 1

                    key = nfe.get("chave")

                    if not key:
                        nfes_without_key.append(nfe)

                        errors.append({
                            "arquivo": filename,
                            "erro": (
                                "NF-e encontrada, porém a chave de acesso "
                                "não pôde ser identificada."
                            ),
                        })

                        continue

                    if key in nfes_by_key:
                        duplicates.append({
                            "arquivo": filename,
                            "chave": key,
                            "arquivoOriginal": (
                                nfes_by_key[key]["arquivo"]
                            ),
                        })

                        continue

                    nfes_by_key[key] = nfe

                except Exception as error:
                    errors.append({
                        "arquivo": filename,
                        "erro": str(error),
                    })

            nfes = list(nfes_by_key.values())

            # O evento pode aparecer antes ou depois da NF-e.
            for nfe in nfes:
                key = nfe.get("chave")

                if key in cancelled_keys:
                    nfe["status"] = "CANCELADA"
                    nfe["canceladaPorEvento"] = True
                else:
                    nfe["canceladaPorEvento"] = False

            status_counts = {
                "AUTORIZADA": 0,
                "CANCELADA": 0,
                "DENEGADA": 0,
                "REJEITADA": 0,
                "PENDENTE": 0,
            }

            for nfe in nfes:
                status = nfe.get("status")

                if status in status_counts:
                    status_counts[status] += 1

            return {
                "metadata": {
                    "arquivosNoZip": len(all_files),
                    "arquivosXml": len(xml_files),
                    "xmlsValidos": valid_xml_count,
                    "xmlsNfe": nfe_xml_count,
                    "nfesUnicas": len(nfes),
                    "nfesDuplicadas": len(duplicates),
                    "nfesSemChave": len(nfes_without_key),
                    "eventosCancelamento": len(cancellations),
                    "chavesCanceladasIdentificadas": len(cancelled_keys),
                    "outrosXmls": len(other_xmls),
                    "erros": len(errors),
                    "tamanhoXmlDescompactadoBytes": total_uncompressed,
                    "status": status_counts,
                },
                "nfes": nfes,
                "duplicates": duplicates,
                "cancellations": cancellations,
                "errors": errors,
                "otherXmls": other_xmls,
            }

    except zipfile.BadZipFile as error:
        raise BatchInspectionError(
            "Não foi possível abrir o arquivo ZIP."
        ) from error


# ============================================================
# RESUMO PARA INSPEÇÃO
# ============================================================

def create_nfe_sample(nfe):
    return {
        "arquivo": nfe.get("arquivo"),
        "chave": nfe.get("chave"),
        "numero": nfe.get("numero"),
        "serie": nfe.get("serie"),
        "modelo": nfe.get("modelo"),
        "dataEmissao": nfe.get("dataEmissao"),
        "naturezaOperacao": nfe.get("naturezaOperacao"),
        "status": nfe.get("status"),
        "emitenteNome": nfe.get("emitenteNome"),
        "emitenteUF": nfe.get("emitenteUF"),
        "destinatarioNome": nfe.get("destinatarioNome"),
        "destinatarioUF": nfe.get("destinatarioUF"),
        "vNF": nfe.get("vNF"),
        "quantidadeItens": nfe.get("quantidadeItens"),
    }


def inspect_nfe_zip(
    zip_stream,
    max_xml_files=2000,
    max_uncompressed_bytes=250 * 1024 * 1024,
    max_single_xml_bytes=10 * 1024 * 1024,
):
    parsed = parse_nfe_zip(
        zip_stream=zip_stream,
        max_xml_files=max_xml_files,
        max_uncompressed_bytes=max_uncompressed_bytes,
        max_single_xml_bytes=max_single_xml_bytes,
    )

    nfes = parsed["nfes"]

    samples = [
        create_nfe_sample(nfe)
        for nfe in nfes[:10]
    ]

    return {
        "summary": parsed["metadata"],
        "samples": samples,
        "duplicates": parsed["duplicates"][:100],
        "cancellations": parsed["cancellations"][:100],
        "errors": parsed["errors"][:100],
    }
