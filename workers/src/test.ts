console.log('Test 1');

async function test() {
  console.log('Test 2 - before dynamic imports');
  await import('dotenv/config');
  console.log('Test 3 - after dotenv');
  const { logger } = await import('./lib/logger');
  console.log('Test 4 - after logger');
  logger.info('Test 5 - logger works');
  console.log('Test 6 - done');
}

test().catch(e => console.error('Error:', e));
