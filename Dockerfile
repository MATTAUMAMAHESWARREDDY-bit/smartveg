FROM node:22-bookworm-slim

# Install Python 3 + pip for scikit-learn & TensorFlow inference workers
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python ML dependencies
COPY requirements.txt ./
RUN pip3 install --no-cache-dir --break-system-packages -r requirements.txt

# Install Node dependencies and build production frontend
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV PYTHON_BIN=python3
ENV KERAS_HOME=/app/image_model/.keras

EXPOSE 3000

CMD ["node", "server/index.js"]
