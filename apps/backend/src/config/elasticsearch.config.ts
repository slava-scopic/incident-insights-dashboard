import { Client } from '@elastic/elasticsearch';

const elasticsearchClient = new Client({
  node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
  requestTimeout: 30000,
  maxRetries: 3,
});

// Test connection
elasticsearchClient
  .info()
  .then((info) => {
    console.log('Elasticsearch connected:', info.version.number);
  })
  .catch((error) => {
    console.error('Elasticsearch connection failed:', error.message);
  });

export default elasticsearchClient;
