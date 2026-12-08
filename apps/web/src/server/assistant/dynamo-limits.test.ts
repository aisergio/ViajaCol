import { describe, expect, it, vi } from 'vitest';
import { createDynamoCounterStore, createMemoryCounterStore } from './dynamo-limits';

describe('contadores en DynamoDB', () => {
  it('suma con ADD y condiciona al máximo, con el vencimiento', async () => {
    const send = vi.fn(async () => ({}));
    const store = createDynamoCounterStore('viajacol-assistant-limits', { send }, (input) => input);
    expect(await store.increment('v#abc#m#202612071500', 6, 1765123456)).toBe(true);
    expect(send).toHaveBeenCalledWith({
      TableName: 'viajacol-assistant-limits',
      Key: { pk: { S: 'v#abc#m#202612071500' } },
      UpdateExpression: 'ADD #c :one SET #e = if_not_exists(#e, :e)',
      ConditionExpression: 'attribute_not_exists(#c) OR #c < :max',
      ExpressionAttributeNames: { '#c': 'c', '#e': 'expiresAt' },
      ExpressionAttributeValues: {
        ':one': { N: '1' },
        ':max': { N: '6' },
        ':e': { N: '1765123456' },
      },
    });
  });

  it('devuelve false cuando la condición falla y propaga otros errores', async () => {
    const limited = createDynamoCounterStore(
      't',
      {
        send: vi.fn(async () => {
          throw Object.assign(new Error('x'), { name: 'ConditionalCheckFailedException' });
        }),
      },
      (input) => input,
    );
    expect(await limited.increment('k', 1, 1)).toBe(false);
    const broken = createDynamoCounterStore(
      't',
      {
        send: vi.fn(async () => {
          throw Object.assign(new Error('x'), { name: 'ProvisionedThroughputExceededException' });
        }),
      },
      (input) => input,
    );
    await expect(broken.increment('k', 1, 1)).rejects.toThrow('x');
  });

  it('en memoria cuenta igual que la tabla', async () => {
    const store = createMemoryCounterStore();
    expect(await store.increment('k', 2, 0)).toBe(true);
    expect(await store.increment('k', 2, 0)).toBe(true);
    expect(await store.increment('k', 2, 0)).toBe(false);
  });
});
