#!/bin/bash

MAX_RETRIES=30
RETRY_COUNT=0

while ! docker exec incident-insights-kafka /opt/kafka/bin/kafka-broker-api-versions.sh --bootstrap-server localhost:9092 > /dev/null 2>&1; do
    RETRY_COUNT=$((RETRY_COUNT+1))
    if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
        echo "- Kafka did not become ready in time"
        exit 1
    fi
    echo "  Waiting for Kafka to be ready... ($RETRY_COUNT/$MAX_RETRIES)"
    sleep 2
done

# Create incidents topic
docker exec incident-insights-kafka /opt/kafka/bin/kafka-topics.sh \
  --bootstrap-server localhost:9092 \
  --create \
  --if-not-exists \
  --topic frontend-incidents \
  --partitions 3 \
  --replication-factor 1 \
  --config retention.ms=604800000

# List all topics to verify
echo "Available Kafka topics"
docker exec incident-insights-kafka /opt/kafka/bin/kafka-topics.sh \
  --bootstrap-server localhost:9092 \
  --list
