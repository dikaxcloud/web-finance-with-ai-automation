package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"os/signal"
	"regexp"
	"syscall"
	"time"

	"github.com/go-redis/redis/v8"
	"github.com/jackc/pgx/v5/pgxpool"
)

var uuidRe = regexp.MustCompile(`^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$`)

type TransactionEvent struct {
	ID          string  `json:"id"`
	UserID      string  `json:"user_id"`
	Type        string  `json:"type"`
	Amount      float64 `json:"amount"`
	Description string  `json:"description"`
	Timestamp   string  `json:"timestamp"`
}

type AnalyticsResult struct {
	UserID        string  `json:"user_id"`
	TotalIncome   float64 `json:"total_income"`
	TotalExpense  float64 `json:"total_expense"`
	Balance       float64 `json:"balance"`
	SavingsRate   float64 `json:"savings_rate"`
	HealthScore   int     `json:"health_score"`
	Period        string  `json:"period"`
}

func main() {
	redisURL := getEnv("REDIS_URL", "redis://localhost:6379/0")
	databaseURL := getEnv("DATABASE_URL", "postgres://user:password@localhost:5432/web_finance?sslmode=disable")

	// Redis
	opts, err := redis.ParseURL(redisURL)
	if err != nil {
		log.Fatalf("Failed to parse Redis URL: %v", err)
	}
	rdb := redis.NewClient(opts)

	// PostgreSQL
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer pool.Close()

	log.Println("Microservice started. Listening for events...")

	// Graceful shutdown
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		for {
			result, err := rdb.BRPop(ctx, 5*time.Second, "transaction:events").Result()
			if err != nil {
				if err == redis.Nil {
					continue
				}
				log.Printf("Redis error: %v", err)
				time.Sleep(time.Second)
				continue
			}

			if len(result) < 2 {
				continue
			}

			var event TransactionEvent
			if err := json.Unmarshal([]byte(result[1]), &event); err != nil {
				log.Printf("Failed to parse event: %v", err)
				continue
			}

			// ?? Redis key injection protection: tolak user_id non-UUID
			// Cegah newline injection (\r\n) yg bisa execute Redis command arbiter
			if !uuidRe.MatchString(event.UserID) {
				log.Printf("Invalid UserID (not UUID): %q � dropping event %s", event.UserID, event.ID)
				continue
			}

			processEvent(ctx, pool, rdb, event)
		}
	}()

	// Health check server
	go startHealthServer()

	<-sigChan
	log.Println("Shutting down microservice...")
}

func processEvent(ctx context.Context, pool *pgxpool.Pool, rdb *redis.Client, event TransactionEvent) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	log.Printf("Processing transaction: %s (%s Rp%.0f)", event.Description, event.Type, event.Amount)

	// Update real-time balance in Redis
	balanceKey := "user:" + event.UserID + ":balance"
	if event.Type == "income" {
		rdb.IncrByFloat(ctx, balanceKey, event.Amount)
	} else {
		rdb.IncrByFloat(ctx, balanceKey, -event.Amount)
	}

	// Calculate and cache analytics
	go calculateAnalytics(ctx, pool, rdb, event.UserID)

	// Publish for real-time WebSocket updates
	publishData, _ := json.Marshal(map[string]interface{}{
		"type":    "transaction_update",
		"payload": event,
	})
	rdb.Publish(ctx, "realtime:updates", string(publishData))
}

func calculateAnalytics(ctx context.Context, pool *pgxpool.Pool, rdb *redis.Client, userID string) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	cacheKey := "user:" + userID + ":analytics"

	// Simple analytics calculation
	var totalIncome, totalExpense float64
	err := pool.QueryRow(ctx, `
		SELECT
			COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0),
			COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)
		FROM transactions
		WHERE user_id = $1
		AND transaction_date >= date_trunc('month', CURRENT_TIMESTAMP)
	`, userID).Scan(&totalIncome, &totalExpense)

	if err != nil {
		log.Printf("Analytics query error: %v", err)
		return
	}

	balance := totalIncome - totalExpense
	savingsRate := 0.0
	if totalIncome > 0 {
		savingsRate = (balance / totalIncome) * 100
	}

	result := AnalyticsResult{
		UserID:       userID,
		TotalIncome:  totalIncome,
		TotalExpense: totalExpense,
		Balance:      balance,
		SavingsRate:  savingsRate,
		HealthScore:  min(100, int(savingsRate*1.5+50)),
		Period:       "monthly",
	}

	data, _ := json.Marshal(result)
	rdb.Set(ctx, cacheKey, string(data), 5*time.Minute)
	log.Printf("Analytics cached for user %s: score=%d", userID, result.HealthScore)
}

func startHealthServer() {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
		w.Write([]byte(`{"status":"ok"}`))
	})

	server := &http.Server{
		Addr:              ":8080",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       30 * time.Second,
	}

	log.Println("Health server on :8080")
	log.Fatal(server.ListenAndServe())
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
