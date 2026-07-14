FROM golang:1.22-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/microservice ./cmd

# ── production stage ──
FROM alpine:3.19

RUN apk --no-cache add ca-certificates tzdata

# Non-root user
RUN addgroup -S -g 1001 app && \
    adduser -S -u 1001 -G app app

WORKDIR /app
COPY --from=builder /app/microservice .

RUN chown -R app:app /app

USER app
EXPOSE 8080

CMD ["./microservice"]
