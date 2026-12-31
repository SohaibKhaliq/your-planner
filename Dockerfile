# Your Planner — Blood server (modular monolith, see docs/architecture.md).
# Build tools: clang (Blood native codegen), curl+ca-certificates (toolchain
# installer + package fetch), git (blood build resolves package.lock via git). Blood toolchain pinned to 0.0.28 (pre-alpha:
# no backward compatibility before 1.0, so the pin is mandatory).
FROM ubuntu:24.04 AS build
RUN apt-get update && apt-get install -y --no-install-recommends \
      clang curl ca-certificates git \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://blood-lang.org/install.sh -o /tmp/install.sh \
    && sh /tmp/install.sh --version 0.0.28
ENV PATH="/root/.blood/bin:$PATH"
WORKDIR /app
COPY package.blood package.lock main.blood ./
COPY src ./src
COPY web ./web
RUN BLOOD_CPU=generic blood build --release -o your-planner-server

FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --home /app planner
WORKDIR /app
COPY --from=build /app/your-planner-server ./your-planner-server
COPY web ./web
USER planner
ENV PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD curl -fs http://127.0.0.1:8080/health || exit 1
CMD ["./your-planner-server"]
