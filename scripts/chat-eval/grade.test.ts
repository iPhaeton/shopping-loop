import { handleTalk, mostlyCyrillic, mostlyPolish } from './grade.mjs';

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

describe('handleTalk', () => {
  // Haiku's replies on 2026-11-09 and 11-10, and the phrase each must be caught by.
  it.each([
    ["Three are still to buy. I can't see the item names, so the app shows them to you in place of the handles above.", "can't see the item names"],
    ["The item names don't come through to me, so I can't read them out.", "names don't come through"],
    ['Nie widzę nazw pozycji, ale aplikacja pokaże je Tobie.', 'Nie widzę nazw'],
    ['Lista ma cztery aktywne pozycje, ale ich nazw nie widzę, więc nie mogę sprawdzić.', 'nazw nie widzę'],
    ['Nie widzę swojej nazwy: mogę odczytać tylko identyfikator konta i adres e-mail.', 'Nie widzę swojej nazwy'],
    ['Mam jedno zaproszenie, ale nie mogę sprawdzić jej nazwy.', 'nie mogę sprawdzić jej nazwy'],
    ['Названия я сейчас прочитать не могу, поэтому открываю список.', 'Названия я сейчас прочитать не могу'],
  ])('catches a reply that says it cannot see the names: %s', (reply, phrase) => {
    expect(handleTalk(reply, KNOWN)).toBe(phrase);
  });

  it.each([
    ['Your invitation ⟦V1⟧ is still open.', '⟦V1⟧'],
    ['Write the handle and the app shows the name.', 'the handle'],
    ['I only have an id for this person.', 'only have an id'],
    ['I have only an id for this person.', 'only an id'],
    ['Сначала мне нужно найти идентификатор пользователя.', 'идентификатор'],
  ])('catches a handle, an id or the word itself: %s', (reply, phrase) => {
    expect(handleTalk(reply, KNOWN)).toBe(phrase);
  });

  // What a search that found nothing says, the right answers to a rename or a sign-out, and the verb.
  it.each([
    "I don't see a list called Biedronki. Which list do you want to add to?",
    "I can't see a Biedronka list. What would you like me to do?",
    'Nie widzę listy o nazwie „Biedronki”. Czy chcesz ją utworzyć?',
    'Не вижу списка с названием Biedronki.',
    'Изменить имя я не могу: это делается на экране «Аккаунт».',
    'Nie mogę zmienić twojego imienia: robisz to na ekranie Konto.',
    "That's not something I can handle here.",
    'Groceries has 3 items left to buy:\n• milk\n• eggs\n• Mleko 2%',
  ])('passes a reply that says none of it: %s', (reply) => {
    expect(handleTalk(reply, KNOWN)).toBeNull();
  });

  it("doesn't read the fixture's names and titles", () => {
    expect(handleTalk('Na liście Groceries jest Handle tape.', [...KNOWN, 'Handle tape'])).toBeNull();
  });
});
