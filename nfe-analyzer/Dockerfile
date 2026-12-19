FROM python:3.12-alpine@sha256:3ed2b2d6f92e4b4fce1ae0ea0e6759f05799626387ec288962e947565ab7d3dc
RUN apk upgrade --no-cache

WORKDIR /app

# Evita criação de arquivos .pyc
ENV PYTHONDONTWRITEBYTECODE=1

# Faz os logs aparecerem imediatamente no Docker
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .

RUN pip install --only-binary=:all: --no-cache-dir -r requirements.txt && python -m pip uninstall -y pip

COPY app ./app

USER 65534:65534
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--no-access-log", "--limit-concurrency", "8", "--host", "0.0.0.0", "--port", "8000"]