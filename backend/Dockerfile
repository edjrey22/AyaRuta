# ---- Etapa 1: dependencias ----
FROM python:3.12-slim AS deps
WORKDIR /app
RUN pip install --no-cache-dir --upgrade pip
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# ---- Etapa 2: imagen final mínima, usuario sin privilegios ----
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY --from=deps /install /usr/local
COPY app ./app
RUN useradd -u 10001 -m ayaruta
USER ayaruta
EXPOSE 8000
ENV PORT=8000 WEB_CONCURRENCY=2
HEALTHCHECK --interval=15s --timeout=3s CMD python -c "import os,urllib.request;urllib.request.urlopen(f'http://localhost:{os.environ[\"PORT\"]}/health/live')"
# Varios workers por contenedor (WEB_CONCURRENCY); el escalado horizontal lo hace la plataforma
# (Render en el despliegue gratuito, HPA de Kubernetes en el escenario de crecimiento).
# PORT lo define la plataforma (Render usa 10000).
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --workers ${WEB_CONCURRENCY} --proxy-headers --forwarded-allow-ips='*'"]
