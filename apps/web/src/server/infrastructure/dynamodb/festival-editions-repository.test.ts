// @vitest-environment node
import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';
import { createDynamoFestivalEditionsRepository } from './festival-editions-repository';

describe('createDynamoFestivalEditionsRepository', () => {
  it('lee la tabla completa siguiendo las páginas', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ Items: [{ festival: 'a' }], LastEvaluatedKey: { festival: 'a' } })
      .mockResolvedValueOnce({ Items: [{ festival: 'b' }] });
    const repo = createDynamoFestivalEditionsRepository('viajacol-events', 'us-east-2', {
      send,
    } as never);

    await expect(repo.scanAll()).resolves.toEqual([{ festival: 'a' }, { festival: 'b' }]);
    expect(send).toHaveBeenCalledTimes(2);
    const [first, second] = send.mock.calls.map(([command]) => command as ScanCommand);
    expect(first!.input).toEqual({ TableName: 'viajacol-events', ExclusiveStartKey: undefined });
    expect(second!.input.ExclusiveStartKey).toEqual({ festival: 'a' });
  });

  it('no sigue más de 10 páginas', async () => {
    const send = vi.fn().mockResolvedValue({ Items: [{}], LastEvaluatedKey: { festival: 'x' } });
    const repo = createDynamoFestivalEditionsRepository('t', 'us-east-2', { send } as never);

    await expect(repo.scanAll()).resolves.toHaveLength(10);
    expect(send).toHaveBeenCalledTimes(10);
  });

  it('una página sin filas da una lista vacía', async () => {
    const send = vi.fn().mockResolvedValue({});
    const repo = createDynamoFestivalEditionsRepository('t', 'us-east-2', { send } as never);
    await expect(repo.scanAll()).resolves.toEqual([]);
  });
});
