FROM ollama/ollama:latest AS builder

RUN nohup ollama serve > /tmp/ollama.log 2>&1 & \
    sleep 10 && \
    ollama pull llama3.1:8b && \
    ollama pull nomic-embed-text-v2-moe

FROM ollama/ollama:latest

COPY --from=builder /root/.ollama /root/.ollama

EXPOSE 11434

CMD ["serve"]