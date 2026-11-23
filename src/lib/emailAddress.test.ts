import { isEmailAddress } from './emailAddress';

/** Step 1's cases for `invite_by_email`'s rule (task 47): the client accepts exactly what it does. */
describe('isEmailAddress', () => {
  const at254 = `${'a'.repeat(254 - '@example.com'.length)}@example.com`;

  it.each([
    ['a@b', 'no dot after the @'],
    ['no-at-sign', 'no @'],
    [`a${at254}`, '255 characters'],
    ['two words@example.com', 'a space'],
    ['a@@example.com', 'two @s'],
    ['', 'nothing'],
    ['   ', 'only spaces'],
    ['@example.com', 'nothing before the @'],
  ])('refuses %j (%s)', (text) => {
    expect(isEmailAddress(text)).toBe(false);
  });

  it.each([
    ['anna.kowalska@gmail.com', 'a common address'],
    [at254, '254 characters'],
    ['  anna@example.com  ', 'spaces around it, trimmed'],
    ['Anna.Kowalska@Gmail.com', 'capitals, which the database lowercases'],
    ['aleksandra.wisniewska-kowalczyk@outlook.com', 'a hyphen'],
  ])('accepts %j (%s)', (text) => {
    expect(isEmailAddress(text)).toBe(true);
  });

  it('counts characters, not UTF-16 units, as Postgres length() does', () => {
    const astral = '😀'.repeat(254 - '@example.com'.length);
    expect(isEmailAddress(`${astral}@example.com`)).toBe(true);
    expect(isEmailAddress(`😀${astral}@example.com`)).toBe(false);
  });
});
