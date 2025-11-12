#!/bin/bash

SCRIPT_DIR=infrastructure/scripts

echo 'Setting up Incident Insights Dashboard...'
npm install
npm run format
npm run build --workspace=packages/shared
docker compose up -d
sleep 20

if docker exec incident-insights-mongodb mongosh --quiet --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
    echo "+ MongoDB is ready"
else
    echo "- MongoDB is not responding"
fi

# Check Elasticsearch
ES_HEALTH=$(curl -s http://localhost:9200/_cluster/health 2>/dev/null)
if echo "$ES_HEALTH" | grep -q '"status":"green"\|"status":"yellow"'; then
    echo "+ Elasticsearch is ready"
else
    echo "- Elasticsearch is not responding: ${ES_HEALTH}"
fi

# Check Redis
if docker exec incident-insights-redis redis-cli ping > /dev/null 2>&1; then
    echo "+ Redis is ready"
else
    echo "- Redis is not responding"
fi

# Check Kafka
if docker exec incident-insights-kafka /opt/kafka/bin/kafka-broker-api-versions.sh --bootstrap-server localhost:9092 > /dev/null 2>&1; then
    echo "+ Kafka is ready"
else
    echo "- Kafka is not responding"
fi

echo "Initializing Kafka topics..."
bash "$SCRIPT_DIR/init-kafka-topics.sh"

echo "Initializing Elasticsearch indices..."
bash "$SCRIPT_DIR/init-elasticsearch.sh"

docker ps --filter "name=incident-insights" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo 'Setup complete. Run 'npm run dev:all' to start development instance.'