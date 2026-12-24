FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv/backend
COPY ml/pyproject.toml ../ml/
COPY ml/src ../ml/src
COPY backend/requirements.txt backend/runtime.lock ./
RUN pip install --no-cache-dir -r requirements.txt -c runtime.lock && pip check \
 && useradd -m triage && mkdir data && chown triage data
COPY backend/app app
COPY backend/alembic alembic
COPY backend/alembic.ini .
USER triage
CMD ["sh","-c","alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --no-access-log"]
