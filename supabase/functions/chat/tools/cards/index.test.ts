import { lookUpFirst } from './index.ts';

// The six cards, named from the handles map, are in `tools/index.test.ts` (`cardFor`).
it('look_up_first names the read to make again', () => {
  expect(lookUpFirst('list_members')).toEqual({
    status: 'refused',
    code: 'look_up_first',
    message: 'read it again with list_members',
  });
});
