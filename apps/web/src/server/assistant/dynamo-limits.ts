import 'server-only';
import type { CounterStore } from '@/server/application/assistant/limits';

/** Cliente mínimo que usa el adaptador (permite probarlo sin AWS). */
export interface UpdateItemClient {
  send(command: unknown): Promise<unknown>;
}

type CommandFactory = (input: Record<string, unknown>) => unknown;

/**
 * Contadores del asistente en DynamoDB (spec 012, research D-06): `UpdateItem` con `ADD` y la condición
 * «no existe o está por debajo del máximo». Si la condición falla, el límite ya se alcanzó. El TTL borra los
 * contadores viejos.
 */
export function createDynamoCounterStore(
  table: string,
  client: UpdateItemClient,
  makeCommand: CommandFactory,
): CounterStore {
  return {
    async increment(key, max, expiresAt) {
      try {
        await client.send(
          makeCommand({
            TableName: table,
            Key: { pk: { S: key } },
            UpdateExpression: 'ADD #c :one SET #e = if_not_exists(#e, :e)',
            ConditionExpression: 'attribute_not_exists(#c) OR #c < :max',
            ExpressionAttributeNames: { '#c': 'c', '#e': 'expiresAt' },
            ExpressionAttributeValues: {
              ':one': { N: '1' },
              ':max': { N: String(max) },
              ':e': { N: String(expiresAt) },
            },
          }),
        );
        return true;
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'ConditionalCheckFailedException')
          return false;
        throw error;
      }
    },
  };
}

let store: Promise<CounterStore> | undefined;

/** Contadores de Lambda, con el SDK cargado solo cuando hacen falta. */
export function getDynamoCounterStore(table: string, region: string): Promise<CounterStore> {
  store ??= import('@aws-sdk/client-dynamodb').then(({ DynamoDBClient, UpdateItemCommand }) =>
    createDynamoCounterStore(
      table,
      new DynamoDBClient({ region }),
      (input) => new UpdateItemCommand(input as never),
    ),
  );
  return store;
}

/** Contadores en memoria para el desarrollo local y el E2E (sin tabla). */
export function createMemoryCounterStore(): CounterStore {
  const counts = new Map<string, number>();
  return {
    async increment(key, max) {
      const current = counts.get(key) ?? 0;
      if (current >= max) return false;
      counts.set(key, current + 1);
      return true;
    },
  };
}
