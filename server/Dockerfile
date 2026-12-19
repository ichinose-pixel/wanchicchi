# わんちっち サーバー（写真の読み取り・3Dモデル作成）。リポジトリのいちばん上で作る：
#   docker build -f server/Dockerfile -t wanchicchi-server .
#   docker build -f server/Dockerfile --build-arg WITH_BLENDER=1 -t wanchicchi-server .   # 骨付け（RIG_PROVIDER=blender）も入れる
# 秘密の値（ANTHROPIC_API_KEY・MESHY_API_KEY）はイメージに入れず、動かす所の秘密の設定（Cloud Run のシークレットなど）から渡す。
FROM python:3.11-slim
ARG WITH_BLENDER=0
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
  && curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
  && apt-get install -y --no-install-recommends nodejs \
  && if [ "$WITH_BLENDER" = "1" ]; then apt-get install -y --no-install-recommends libxi6 libxkbcommon0 libsm6 libgl1 && pip install --no-cache-dir bpy numpy; fi \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm install --no-save tsx
COPY server/src ./src
COPY scripts/dog3d /app/scripts/dog3d
COPY assets/models /app/assets/models
ENV NODE_ENV=production PORT=8080 DATA_DIR=/tmp/wanchicchi ATTEST_MODE=ios
EXPOSE 8080
CMD ["npx", "tsx", "src/index.ts"]
