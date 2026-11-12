import { listOrdersQuerySchema } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { readListParams } from './list-params';

describe('readListParams', () => {
  it('reads an address the schema knows', () => {
    expect(readListParams(listOrdersQuerySchema, { page: '3', q: 'ada' })).toMatchObject({
      page: 3,
      q: 'ada',
    });
  });

  it('drops a parameter the schema does not know, as a link to an order carries one', () => {
    expect(readListParams(listOrdersQuerySchema, { order: 'abc', page: '2' })).toMatchObject({
      page: 2,
    });
  });

  it('drops a value that is wrong and keeps the rest', () => {
    expect(readListParams(listOrdersQuerySchema, { page: 'x', q: 'ada' })).toMatchObject({
      page: 1,
      q: 'ada',
    });
  });

  it('takes the first of a repeated parameter', () => {
    expect(readListParams(listOrdersQuerySchema, { page: ['4', '5'] })).toMatchObject({ page: 4 });
  });
});
