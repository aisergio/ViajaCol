import 'server-only';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import type { FestivalEditionsRepository } from '@/server/application/festivals/ports';

type DocumentClient = Pick<DynamoDBDocumentClient, 'send'>;

/** 26 filas caben en una página; el límite solo evita un ciclo sin fin si la tabla creciera mal. */
const MAX_PAGES = 10;

/** Adaptador de DynamoDB para la tabla de ediciones (research D-01): un `Scan` paginado. */
export function createDynamoFestivalEditionsRepository(
  tableName: string,
  region: string,
  client?: DocumentClient,
): FestivalEditionsRepository {
  const documents = client ?? DynamoDBDocumentClient.from(new DynamoDBClient({ region }));

  return {
    async scanAll() {
      const rows: unknown[] = [];
      let startKey: Record<string, unknown> | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const result = await documents.send(
          new ScanCommand({ TableName: tableName, ExclusiveStartKey: startKey }),
        );
        rows.push(...(result.Items ?? []));
        startKey = result.LastEvaluatedKey;
        if (!startKey) break;
      }
      return rows;
    },
  };
}
