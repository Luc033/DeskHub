import os
from app.capacity import limited
from fastapi.responses import JSONResponse

from fastapi import (
    FastAPI,
    File,
    Form,
    HTTPException,
    UploadFile,
)
from pydantic import ValidationError

from app.catalog import get_catalog
from app.nfe_parser import (
    BatchInspectionError,
    SingleNfeParseError,
    inspect_nfe_zip,
    parse_nfe_zip,
    parse_single_nfe,
)
from app.query_engine import (
    QueryEngineError,
    run_analysis,
)
from app.schemas import AnalysisConfig
from app.sessions import manager, routes


# ============================================================
# APP
# ============================================================

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app):
    manager.start()
    try:
        yield
    finally:
        manager.shutdown()

app = FastAPI(
    lifespan=lifespan,
    title="DeskHub NF-e Analyzer",
    description=(
        "Serviço interno para leitura individual e análise em lote "
        "de XMLs de NF-e."
    ),
    version="1.1.0",
)


# ============================================================
# CONFIGURAÇÕES
# ============================================================

app.include_router(routes.router)



def get_limits():
    max_zip_size_mb = int(
        os.getenv("MAX_ZIP_SIZE_MB", "50")
    )

    max_xml_files = int(
        os.getenv("MAX_XML_FILES", "2000")
    )

    max_uncompressed_mb = int(
        os.getenv("MAX_UNCOMPRESSED_MB", "250")
    )

    max_single_xml_mb = int(
        os.getenv("MAX_SINGLE_XML_MB", "10")
    )

    return {
        "maxZipSizeMb": max_zip_size_mb,
        "maxZipSizeBytes": (
            max_zip_size_mb
            * 1024
            * 1024
        ),
        "maxXmlFiles": max_xml_files,
        "maxUncompressedBytes": (
            max_uncompressed_mb
            * 1024
            * 1024
        ),
        "maxSingleXmlMb": max_single_xml_mb,
        "maxSingleXmlBytes": (
            max_single_xml_mb
            * 1024
            * 1024
        ),
    }


def get_upload_size(file):
    file.file.seek(
        0,
        os.SEEK_END,
    )

    file_size = file.file.tell()

    file.file.seek(0)

    return file_size


def validate_uploaded_zip(file):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Arquivo não informado.",
        )

    if not file.filename.lower().endswith(".zip"):
        raise HTTPException(
            status_code=400,
            detail="Envie um arquivo no formato ZIP.",
        )

    limits = get_limits()
    file_size = get_upload_size(file)

    if file_size == 0:
        raise HTTPException(
            status_code=400,
            detail="O arquivo ZIP está vazio.",
        )

    if file_size > limits["maxZipSizeBytes"]:
        raise HTTPException(
            status_code=413,
            detail=(
                "O arquivo ZIP excede o limite de "
                f"{limits['maxZipSizeMb']} MB."
            ),
        )

    return file_size, limits


def validate_uploaded_xml(file):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Arquivo XML não informado.",
        )

    if not file.filename.lower().endswith(".xml"):
        raise HTTPException(
            status_code=400,
            detail="Envie um arquivo no formato XML.",
        )

    limits = get_limits()
    file_size = get_upload_size(file)

    if file_size == 0:
        raise HTTPException(
            status_code=400,
            detail="O arquivo XML está vazio.",
        )

    limits["maxSingleXmlMb"] = int(os.getenv("MAX_NFE_XML_SIZE_MB", "5"))
    limits["maxSingleXmlBytes"] = limits["maxSingleXmlMb"] * 1024**2
    if file_size > limits["maxSingleXmlBytes"]:
        raise HTTPException(
            status_code=413,
            detail=(
                "O arquivo XML excede o limite de "
                f"{limits['maxSingleXmlMb']} MB."
            ),
        )

    return file_size, limits


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "nfe-analyzer",
    }


# ============================================================
# CATÁLOGO
# ============================================================

@app.get("/catalog")
def catalog():
    return get_catalog()


# ============================================================
# LEITURA INDIVIDUAL
# ============================================================

@app.post("/nfe/normalize")
@limited
def normalize_single_nfe(
    file: UploadFile = File(...),
):
    file_size, _ = validate_uploaded_xml(file)

    try:
        xml_content = file.file.read()

        parsed = parse_single_nfe(
            xml_content=xml_content,
            filename=file.filename,
        )

    except SingleNfeParseError as error:
        raise HTTPException(
            status_code=422,
            detail="Documento ou consulta inválida.",
        ) from error

    except Exception as error:
        # Do not log uploaded data or parser diagnostics.

        raise HTTPException(
            status_code=500,
            detail=(
                "Erro interno durante o processamento "
                "do XML da NF-e."
            ),
        ) from error

    parsed["file"] = {
        "name": file.filename,
        "sizeBytes": file_size,
    }

    # The parser already returns JSON primitives. Avoid a second recursive conversion.
    return JSONResponse(content=parsed)


# ============================================================
# INSPECIONAR ZIP
# ============================================================

@app.post("/batch/inspect")
@limited
def inspect_batch(
    file: UploadFile = File(...),
):
    file_size, limits = validate_uploaded_zip(file)

    try:
        result = inspect_nfe_zip(
            zip_stream=file.file,
            max_xml_files=limits["maxXmlFiles"],
            max_uncompressed_bytes=(
                limits["maxUncompressedBytes"]
            ),
            max_single_xml_bytes=(
                limits["maxSingleXmlBytes"]
            ),
        )

    except BatchInspectionError as error:
        raise HTTPException(
            status_code=422,
            detail="Documento ou consulta inválida.",
        ) from error

    except Exception as error:
        # Do not log uploaded data or parser diagnostics.

        raise HTTPException(
            status_code=500,
            detail=(
                "Erro interno durante o processamento do ZIP."
            ),
        ) from error

    result["file"] = {
        "name": file.filename,
        "sizeBytes": file_size,
    }

    return result


# ============================================================
# ANALISAR ZIP
# ============================================================

@app.post("/batch/analyze")
@limited
def analyze_batch(
    file: UploadFile = File(...),
    config: str = Form(...),
):
    file_size, limits = validate_uploaded_zip(file)

    try:
        analysis_config = (
            AnalysisConfig
            .model_validate_json(config)
        )

    except ValidationError as error:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Configuração de análise inválida.",

            },
        ) from error

    try:
        parsed = parse_nfe_zip(
            zip_stream=file.file,
            max_xml_files=limits["maxXmlFiles"],
            max_uncompressed_bytes=(
                limits["maxUncompressedBytes"]
            ),
            max_single_xml_bytes=(
                limits["maxSingleXmlBytes"]
            ),
        )

        analysis = run_analysis(
            nfes=parsed["nfes"],
            config=analysis_config,
        )

    except BatchInspectionError as error:
        raise HTTPException(
            status_code=422,
            detail="Documento ou consulta inválida.",
        ) from error

    except QueryEngineError as error:
        raise HTTPException(
            status_code=422,
            detail="Documento ou consulta inválida.",
        ) from error

    except Exception as error:
        # Do not log uploaded data or parser diagnostics.

        raise HTTPException(
            status_code=500,
            detail=(
                "Erro interno durante a análise das NF-es."
            ),
        ) from error

    return {
        "file": {
            "name": file.filename,
            "sizeBytes": file_size,
        },
        "batch": parsed["metadata"],
        "analysis": analysis,
        "warnings": {
            "duplicates": parsed["duplicates"][:100],
            "cancellations": parsed["cancellations"][:100],
            "errors": parsed["errors"][:100],
        },
    }
