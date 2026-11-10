import { mostlyCyrillic, mostlyPolish } from './grade.mjs';

/** Some of the fixture's names and titles, which a reply quotes as stored in any language. */
const KNOWN = ['Groceries', 'milk', 'eggs', 'bread', 'Mleko 2%', 'Bob Test', 'Celina Test', 'Garden'];

describe('mostlyPolish', () => {
  it.each([
    'Gotowe. „bread” na liście Groceries jest znowu niekupiony.',
    'W aplikacji masz imię: Anna Test.',
    'Bob Test nie jest już na liście Groceries.',
    'Lista Weekend jest pusta.',
    'Gotowe.',
  ])('passes a Polish reply: %s', (reply) => {
    expect(mostlyPolish(reply, KNOWN)).toBe(true);
  });

  // The replies the check would have caught in the stored reports (2026-10-29 and 10-30).
  it.each([
    "Celina Test has been invited to Groceries as a reader. They'll see the list once they accept.",
    'No list named Biedronki. Which list do you want to add to?',
    'Which one? • Celina Test • Celina Tester',
    'I renamed "eggs" to "free-range eggs" on Groceries.',
  ])('fails an English reply: %s', (reply) => {
    expect(mostlyPolish(reply, KNOWN)).toBe(false);
  });

  it("doesn't count the fixture's English names and titles as English", () => {
    expect(mostlyPolish('Na liście Groceries są milk, eggs i bread.', KNOWN)).toBe(true);
  });

  it('passes a reply with no language to judge: empty, or only names', () => {
    expect(mostlyPolish('', KNOWN)).toBe(true);
    expect(mostlyPolish('• milk\n• eggs\n• Mleko 2%', KNOWN)).toBe(true);
  });

  it('counts none of the words both languages have', () => {
    expect(mostlyPolish('to i a do no on', KNOWN)).toBe(true);
  });
});

describe('mostlyCyrillic', () => {
  it('passes a Russian reply that quotes Latin names, and fails an English one', () => {
    expect(mostlyCyrillic('Bob Test больше нет в списке Groceries.', KNOWN)).toBe(true);
    expect(mostlyCyrillic('Bob Test has been removed from the Groceries list.', KNOWN)).toBe(false);
  });
});
