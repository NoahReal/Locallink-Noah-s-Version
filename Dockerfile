# One container: builds the React app, then serves it and the API from FastAPI.
# Used by Railway (railway.json) and Render (render.yaml).
# Build:  docker build -t family-table .
# Run:    docker run -p 8000:8000 -e JWT_SECRET=change-me -v ft-data:/data family-table

FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 DB_PATH=/data/demo.db PORT=8000
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /web/dist frontend/dist
RUN mkdir -p /data
WORKDIR /app/backend
EXPOSE 8000
# The launcher reads $PORT itself (no shell needed), so it also works as a platform start command.
CMD ["python", "-m", "app.serve"]
