#!/bin/bash

MAX_RETRIES=30
RETRY_COUNT=0

while true; do
    HEALTH_RESPONSE=$(curl -s http://localhost:9200/_cluster/health 2>/dev/null)
    if echo "$HEALTH_RESPONSE" | grep -q '"status":"green"\|"status":"yellow"'; then
        echo "+ Elasticsearch is ready"
        break
    fi
    
    RETRY_COUNT=$((RETRY_COUNT+1))
    if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
        echo "- Elasticsearch did not become ready in time"
        echo "Last response: $HEALTH_RESPONSE"
        exit 1
    fi
    echo "  Waiting for Elasticsearch to be ready... ($RETRY_COUNT/$MAX_RETRIES)"
    sleep 2
done

# Create incidents index with mappings
HTTP_RESPONSE=$(curl -s -w "\n%{http_code}" -X PUT "http://localhost:9200/incidents" \
  -H 'Content-Type: application/json' \
  -d @- <<'EOF' 2>/dev/null
{
  "settings": {
    "number_of_shards": 1,
    "number_of_replicas": 0,
    "index.max_result_window": 10000,
    "analysis": {
      "normalizer": {
        "lowercase_normalizer": {
          "type": "custom",
          "filter": ["lowercase"]
        }
      }
    }
  },
  "mappings": {
    "properties": {
      "eventId": { "type": "keyword" },
      "timestamp": { "type": "date" },
      "userId": {
        "type": "text",
        "fields": {
          "keyword": {
            "type": "keyword",
            "ignore_above": 256,
            "normalizer": "lowercase_normalizer"
          }
        }
      },
      "browser": {
        "type": "text",
        "fields": {
          "keyword": {
            "type": "keyword",
            "ignore_above": 256,
            "normalizer": "lowercase_normalizer"
          }
        }
      },
      "url": {
        "type": "text",
        "fields": {
          "keyword": {
            "type": "keyword",
            "ignore_above": 512
          }
        }
      },
      "errorMessage": { "type": "text" },
      "stackTrace": { "type": "text" }
    }
  }
}
EOF
)
HTTP_CODE=$(echo "$HTTP_RESPONSE" | tail -n1)
RESPONSE_BODY=$(echo "$HTTP_RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "201" ]; then
    echo "[OK] Index created"
elif echo "$RESPONSE_BODY" | grep -q "resource_already_exists_exception"; then
    echo "[SKIP] Index already exists"
    curl -s "http://localhost:9200/_cluster/health/incidents?pretty" | grep -E '"status"|"number_of"'
else
    echo "[ERROR] Failed (HTTP $HTTP_CODE)"
fi