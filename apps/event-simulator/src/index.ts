import { Kafka, Producer } from 'kafkajs';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

const browsers = ['Chrome', 'Firefox', 'Safari', 'Edge'];
const urls = ['/dashboard', '/profile', '/settings', '/checkout', '/products', '/cart'];
const errorMessages = [
  'Uncaught TypeError: undefined is not a function',
  'Network request failed: 404 Not Found',
  'Cannot read property map of undefined',
  'Invalid state: Component already destroyed',
  'Payment processing failed: timeout exceeded',
  'Failed to fetch: Network error',
  'CORS policy: No Access-Control-Allow-Origin header',
  'Maximum call stack size exceeded',
];

const generateUserId = (): string => {
  return `user-${Math.floor(Math.random() * 1000)}`;
};

const generateEvent = () => {
  return {
    timestamp: new Date().toISOString(),
    userId: generateUserId(),
    browser: browsers[Math.floor(Math.random() * browsers.length)],
    url: urls[Math.floor(Math.random() * urls.length)],
    errorMessage: errorMessages[Math.floor(Math.random() * errorMessages.length)],
    stackTrace: `at ${['main.ts', 'api.service.ts', 'component.ts', 'utils.ts'][Math.floor(Math.random() * 4)]}:${Math.floor(Math.random() * 200)}`,
  };
};

const startSimulator = async (): Promise<void> => {
  const brokers = (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(',');
  const topic = process.env.KAFKA_TOPIC ?? 'frontend-incidents';

  const kafka = new Kafka({
    clientId: 'incident-insights-simulator',
    brokers,
  });

  const producer: Producer = kafka.producer();

  try {
    await producer.connect();
    console.log('Event simulator connected to Kafka');
    console.log(`Producing events to topic: ${topic}`);
    console.log('Rate: 1 event every 2 seconds (fast mode) for first 1000 events');

    let eventCount = 0;
    let intervalId: NodeJS.Timeout | null = null;

    const sendEvent = async () => {
      const event = generateEvent();

      try {
        await producer.send({
          topic,
          messages: [
            {
              value: JSON.stringify(event),
            },
          ],
        });

        eventCount++;
        console.log(`[${eventCount}] Sent event: ${event.errorMessage.substring(0, 50)}...`);

        // Switch to slow mode after 1000 events
        if (eventCount === 1000 && intervalId) {
          console.log('\n=== Reached 1000 events threshold ===');
          console.log('Switching to slow mode: 1 event every 10 seconds\n');

          clearInterval(intervalId);
          intervalId = setInterval(sendEvent, 10000);
        }
      } catch (error) {
        console.error('Error sending event:', error instanceof Error ? error.message : error);
      }
    };

    // Start with fast mode: 1 event every 2 seconds
    intervalId = setInterval(sendEvent, 2000);
  } catch (error) {
    console.error('Failed to connect producer:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
};

const gracefulShutdown = async (): Promise<void> => {
  console.log('Shutting down simulator...');
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

startSimulator();
