import { compare, inScope, violationsIn } from './code-rules.mjs';

/** A fixture is one file's text under a path of the layout, since the path decides what applies. */
const COMPONENT = 'src/components/Row/index.tsx';
const SCREEN = 'src/screens/ListsScreen/index.tsx';
const HOOK = 'src/components/Row/useRow.ts';
const MODULE = 'src/lib/parser/index.ts';
const EDGE = 'supabase/functions/chat/loop.ts';

const found = (file: string, text: string): string[] =>
  violationsIn(file, text).map(({ rule, name }: { rule: string; name: string }) => `${rule} ${name}`);

/** A `.map` render lambda running exactly `lines` lines, inside a component. */
function renderLambda(lines: number): string {
  const children = Array.from({ length: lines - 4 }, () => '        <Text />').join('\n');
  return `export function Row({ rows }: Props) {
  return rows.map((row) => (
      <View key={row}>
${children}
      </View>
  ));
}`;
}

describe('Rule 1: named nested functions', () => {
  it('fails a named function in a component, whichever way it is written', () => {
    const text = `export function Row() {
      function open() {}
      const close = () => {};
      const save = useCallback(() => {}, []);
      return <View />;
    }`;
    expect(found(COMPONENT, text)).toEqual(['rule1-named Row.open', 'rule1-named Row.close', 'rule1-named Row.save']);
  });

  it('fails one however deep in a component it sits', () => {
    const text = `export function Row() {
      useEffect(() => {
        const load = async () => {};
        void load();
      }, []);
      return <View />;
    }`;
    expect(found(COMPONENT, text)).toEqual(['rule1-named Row.load']);
  });

  it('A1: passes a function in a hook that closes over the hook', () => {
    const text = `export function useRow() {
      const [name, setName] = useState('');
      function save() {
        setName(name.trim());
      }
      const clear = useCallback(() => setName(''), []);
      return { save, clear };
    }`;
    expect(found(HOOK, text)).toEqual([]);
  });

  it('passes a function in a hook that closes over the hook through another function', () => {
    const text = `export function useRow() {
      const live = useRef(0);
      const send = useCallback(() => {
        const current = () => live.current;
        return current();
      }, []);
      return { send };
    }`;
    expect(found(HOOK, text)).toEqual([]);
  });

  it('fails a function in a hook that closes over nothing, which could be hoisted', () => {
    const text = `export function useRow() {
      const pad = (text: string) => ' ' + text;
      return pad;
    }`;
    expect(found(HOOK, text)).toEqual(['rule1-named useRow.pad']);
  });

  it('does not take a parameter or a property sharing a name for a capture', () => {
    const text = `export function useRow() {
      const [name] = useState('');
      const pad = (name: string) => ' ' + name;
      const nameOf = (row: { name: string }) => row.name;
      return { name, pad, nameOf };
    }`;
    expect(found(HOOK, text)).toEqual(['rule1-named useRow.pad', 'rule1-named useRow.nameOf']);
  });

  it('leaves a factory to the allow-list, closure or not', () => {
    const text = `export function createParser() {
      let buffer = '';
      const take = () => buffer;
      return { take };
    }`;
    expect(found(MODULE, text)).toEqual(['rule1-named createParser.take']);

    const violations = violationsIn(MODULE, text);
    const entry = { file: MODULE, rule: 'rule1-named', name: 'createParser.take', reason: 'Holds the buffer.' };
    expect(compare(violations, [entry]).fresh).toEqual([]);
  });

  it('reads supabase/functions too', () => {
    expect(found(EDGE, 'export function run() { const pad = () => 1; return pad(); }')).toEqual([
      'rule1-named run.pad',
    ]);
  });

  it('passes a function at module level', () => {
    expect(found(MODULE, 'function pad() {}\nexport const trim = () => pad();')).toEqual([]);
  });
});

describe('Rule 1: unnamed functions', () => {
  it('A2: passes a callback handed to a React hook, a cleanup, and a state updater', () => {
    const text = `export function Row() {
      const [count, setCount] = useState(() => 0);
      useEffect(() => {
        return () => clearTimeout(0);
      }, []);
      const total = useMemo(() => count + 1, [count]);
      setCount((previous) => previous + 1);
      return <Text>{total}</Text>;
    }`;
    expect(found(COMPONENT, text)).toEqual([]);
  });

  it('A3: passes a lambda at its call site, whatever is being called', () => {
    const text = `export async function load(rows: string[]) {
      setTimeout(() => {
        rows.pop();
        rows.pop();
      }, 10);
      window.addEventListener('focus', () => undefined);
      await inOrder(() => read());
      await new Promise((resolve) => resolve(1));
      await (async () => read())();
      return rows.filter((row) => row).sort((a, b) => a.localeCompare(b));
    }`;
    expect(found(MODULE, text)).toEqual([]);
  });

  it("A3: passes a member of an object literal, a factory's product included", () => {
    const text = `export function arrangeRows(rows: string[]) {
      return arrange(rows, { text: (row) => row });
    }
    export function createParser() {
      return { push(chunk: string) { return chunk; } };
    }`;
    expect(found(MODULE, text)).toEqual([]);
  });

  it('A3: passes a JSX prop lambda of one expression or one statement', () => {
    const text = `export function Row({ onOpen }: Props) {
      return <Pressable onPress={() => onOpen(1)} onLongPress={() => { onOpen(2); }} />;
    }`;
    expect(found(COMPONENT, text)).toEqual([]);
  });

  it('fails a JSX prop lambda of more than one statement', () => {
    const text = `export function Row({ onOpen }: Props) {
      return <Pressable onPress={() => { onOpen(1); onOpen(2); }} />;
    }`;
    expect(found(COMPONENT, text)).toEqual(['rule1-lambda Row.onPress']);
  });

  it('fails one that a condition chooses', () => {
    const text = `export function Row({ ok, onOpen }: Props) {
      return <Pressable onPress={ok ? () => { onOpen(1); onOpen(2); } : undefined} />;
    }`;
    expect(found(COMPONENT, text)).toEqual(['rule1-lambda Row.onPress']);
  });

  it('A4: passes a render lambda of 10 lines and fails one of 11', () => {
    expect(found(COMPONENT, renderLambda(10))).toEqual([]);
    expect(found(COMPONENT, renderLambda(11))).toEqual(['rule1-render Row.map']);
  });

  it('A4: passes a short render lambda of several statements', () => {
    const text = `export function Rows() {
      return <FlatList renderItem={({ item }) => {
        const title = item.title;
        return <Text>{title}</Text>;
      }} />;
    }`;
    expect(found('src/components/Rows/index.tsx', text)).toEqual([]);
  });

  it('reports a long named render block once, as a render block', () => {
    const text = `export function Row() {
      const renderCard = () => (
        <View>
          <Text />
          <Text />
          <Text />
          <Text />
          <Text />
          <Text />
          <Text />
        </View>
      );
      return renderCard();
    }`;
    expect(found(COMPONENT, text)).toEqual(['rule1-render Row.renderCard']);
  });

  it('names an immediately invoked render block after the value it computes', () => {
    const body = Array.from({ length: 10 }, () => '<Text />').join('\n');
    const text = `export function Row() {
      const ending = (() => {
        return <View>
          ${body}
        </View>;
      })();
      return ending;
    }`;
    expect(found(COMPONENT, text)).toEqual(['rule1-render Row.ending']);
  });
});

describe('Rule 1: screens and providers', () => {
  const stateful = `export function ListsScreen() {
    const [query] = useState('');
    const list = useRef(null);
    useEffect(() => {}, []);
    return <View />;
  }`;
  const inFile = (file: string) => found(file, stateful).filter((violation) => violation.startsWith('rule1-state'));

  it('fails state in a screen', () => {
    expect(inFile(SCREEN)).toEqual([
      'rule1-state ListsScreen.useState',
      'rule1-state ListsScreen.useRef',
      'rule1-state ListsScreen.useEffect',
    ]);
  });

  it('fails state in a provider', () => {
    expect(inFile('src/state/ChatContext/index.tsx')).toHaveLength(3);
  });

  it("passes it in any other component, a screen's children and the screen's hook included", () => {
    expect(inFile(COMPONENT)).toEqual([]);
    expect(inFile('src/screens/ListsScreen/Card/index.tsx')).toEqual([]);
    expect(inFile('src/screens/ListsScreen/useListsScreen.tsx')).toEqual([]);
  });

  it('numbers a repeat, so a new one is caught while the others are listed', () => {
    const text = `export function ListsScreen() {
      const [a] = useState(0);
      const [b] = useState(0);
      const [c] = useState(0);
      return <View />;
    }`;
    const violations = violationsIn(SCREEN, text);
    expect(violations.map(({ name }: { name: string }) => name)).toEqual([
      'ListsScreen.useState',
      'ListsScreen.useState#2',
      'ListsScreen.useState#3',
    ]);
    const listed = (name: string) => ({ file: SCREEN, rule: 'rule1-state', name, reason: 'baseline' });
    const allowList = [listed('ListsScreen.useState'), listed('ListsScreen.useState#2')];
    expect(compare(violations, allowList).fresh).toEqual([
      { file: SCREEN, line: 4, rule: 'rule1-state', name: 'ListsScreen.useState#3' },
    ]);
  });
});

describe('Rule 2: types', () => {
  const declarations = `type Row = string;
    export interface Page { rows: Row[] }
    export enum Mode { On }
    export const read = (): Page => ({ rows: [] });`;

  it('fails every kind of declaration beside code', () => {
    expect(found(MODULE, declarations)).toEqual(['rule2-type Row', 'rule2-type Page', 'rule2-type Mode']);
    expect(found(EDGE, declarations)).toEqual(['rule2-type Row', 'rule2-type Page', 'rule2-type Mode']);
  });

  it('fails one declared inside a function', () => {
    expect(found(MODULE, 'export function read() { type Page = string; return null as unknown as Page; }')).toEqual([
      'rule2-type Page',
    ]);
  });

  it('passes declarations in a types.ts', () => {
    expect(found('src/lib/parser/types.ts', declarations)).toEqual([]);
  });

  it('passes a file holding nothing but types, whatever its name', () => {
    expect(found('src/lib/shapes.ts', "import type { A } from './a';\nexport type B = A;")).toEqual([]);
  });

  it('fails inline props, wrapped or combined with a named type', () => {
    expect(found(COMPONENT, 'export function Row({ a }: { a: string }) { return <Text>{a}</Text>; }')).toEqual([
      'rule2-props Row',
    ]);
    expect(found(COMPONENT, 'export const Row = memo(({ a }: { a: string }) => <Text>{a}</Text>);')).toEqual([
      'rule2-props Row',
    ]);
    expect(found(COMPONENT, 'export function Row(props: Props & { a: string }) { return <Text />; }')).toEqual([
      'rule2-props Row',
    ]);
  });

  it('passes named props, and an inline annotation on anything but a component', () => {
    expect(found(COMPONENT, 'export function Row({ a }: Props) { return <Text>{a}</Text>; }')).toEqual([]);
    expect(found(MODULE, 'export function pad({ a }: { a: string }) { return a; }')).toEqual([]);
  });
});

describe('Rule 3: hooks', () => {
  it('fails a hook defined in a .tsx file, either way it is written', () => {
    expect(found(COMPONENT, 'export function useRow() { return 1; }')).toEqual(['rule3-hook useRow']);
    expect(found(COMPONENT, 'export const useRow = () => 1;')).toEqual(['rule3-hook useRow']);
  });

  it('passes a hook in a .ts file', () => {
    expect(found(HOOK, 'export function useRow() { return 1; }')).toEqual([]);
  });

  it('fails themedStyles anywhere but a styles.ts', () => {
    const text = 'export const useStyles = themedStyles((colors) => ({ row: { color: colors.text } }));';
    expect(found(COMPONENT, text)).toEqual(['rule3-styles useStyles']);
    expect(found('src/components/Row/styles.ts', text)).toEqual([]);
  });

  it('stays out of supabase/functions, which has no UI', () => {
    expect(found(EDGE, 'export const useRow = () => themedStyles(1);')).toEqual([]);
  });
});

describe('Rule 4: components', () => {
  it("fails every component past the one named for the file's folder", () => {
    const text = `function Cell() { return <View />; }
      export function Row() { return <Cell />; }
      const Gap = memo(() => <View />);`;
    expect(found(COMPONENT, text)).toEqual(['rule4 Cell', 'rule4 Gap']);
  });

  it('takes the name from the file outside a folder', () => {
    const text = `function Quiet() { return null; }
      export function App() { return <Quiet />; }`;
    expect(found('App.tsx', text)).toEqual(['rule4 Quiet']);
  });

  it('keeps the first when none is named for the file', () => {
    const text = `export function PlusIcon() { return <Svg />; }
      export function CloseIcon() { return <Svg />; }`;
    expect(found('src/components/icons/index.tsx', text)).toEqual(['rule4 CloseIcon']);
  });

  it('passes one component and functions that are not components', () => {
    const text = `const label = () => 'row';
      export function App() { return <Text>{label()}</Text>; }`;
    expect(found('App.tsx', text)).toEqual([]);
  });

  it('stays out of supabase/functions', () => {
    expect(found(EDGE, 'export function Alpha() {}\nexport function Beta() {}')).toEqual([]);
  });
});

describe('Rule 5: constants', () => {
  it('fails an UPPER_SNAKE const beside code, whatever its value', () => {
    const text = `const LIMIT = 5;
      export const TABLE = build();
      export const read = () => [LIMIT, TABLE];`;
    expect(found(MODULE, text)).toEqual(['rule5 LIMIT', 'rule5 TABLE']);
    expect(found(EDGE, text)).toEqual(['rule5 LIMIT', 'rule5 TABLE']);
  });

  it('fails pure literal data under any other name', () => {
    const text = `export const initialState = { rows: [], status: 'loading' as const };
      export const read = () => initialState;`;
    expect(found(MODULE, text)).toEqual(['rule5 initialState']);
  });

  it('fails a value built only from other constants', () => {
    const text = `const MAX = 2;
      const limits = [MAX, MAX * 2];
      const seen = new Set(limits);
      export const read = () => seen;`;
    expect(found(MODULE, text)).toEqual(['rule5 MAX', 'rule5 limits', 'rule5 seen']);
  });

  it('passes functions, instances, and a constant local to a function', () => {
    const text = `export const fold = (text: string) => text;
      export const cache = new WeakMap();
      export const Stack = createStack();
      export function read() { const minutes = 5; return minutes; }`;
    expect(found(MODULE, text)).toEqual([]);
  });

  it('passes constants in a constants.ts, code beside them or not', () => {
    const text = 'export const LIMIT = 5;\nexport const read = () => LIMIT;';
    expect(found('src/lib/parser/constants.ts', text)).toEqual([]);
  });

  it('passes a file holding nothing but constants, whatever its name', () => {
    expect(found('src/lib/zoneCoords.ts', 'export const ZONES = [1];\nexport const size = 1;')).toEqual([]);
  });

  it('treats a type beside constants as Rule 2 alone', () => {
    expect(found('src/theme/index.ts', 'export type Palette = string;\nexport const day = "#fff";')).toEqual([
      'rule2-type Palette',
    ]);
  });
});

describe('Rule 6: classes in the chat function', () => {
  const CLASS = 'supabase/functions/chat/tools/Resolver.ts';

  it('passes a class alone in a file named for it, with helpers it keeps to itself', () => {
    const text = `const encoder = new TextEncoder();
      function size(text: string) { return encoder.encode(text).length; }
      export class Resolver { read(text: string) { return size(text); } }`;
    expect(found(CLASS, text)).toEqual([]);
  });

  it('fails a class in a file named otherwise, an index included', () => {
    const text = 'export class Resolver {}';
    expect(found('supabase/functions/chat/tools/index.ts', text)).toEqual(['rule6-class Resolver']);
    expect(found('supabase/functions/chat/tools/resolver.ts', text)).toEqual(['rule6-class Resolver']);
  });

  it('fails a second class, one assigned, and one declared inside a function', () => {
    const text = `export class Resolver {}
      class Cache {}
      const Failure = class extends Error {};
      function make() { return new (class {})(); }`;
    expect(found(CLASS, text)).toEqual(['rule6-class Cache', 'rule6-class Failure', 'rule6-class class']);
  });

  it("fails anything else the class's file exports, past the types Rule 2 already moves", () => {
    const text = `export class Resolver {}
      export function helper() {}
      export const limit = () => 1;
      export { helper as alias };
      export type { Row } from './types.ts';`;
    expect(found(CLASS, text)).toEqual(['rule6-export helper', 'rule6-export limit', 'rule6-export alias']);
  });

  it('stays out of the rest of the code', () => {
    const text = 'export class Failure extends Error {}\nexport function fail() {}';
    expect(found('supabase/functions/_shared/apple/index.ts', text)).toEqual([]);
    expect(found(MODULE, text)).toEqual([]);
  });
});

describe("Rule 7: a component's helpers in utils.ts", () => {
  it("fails every function in a component's index.tsx but its components, either way it is written", () => {
    const text = `function label() { return 'row'; }
      const pad = (n: number) => n + 1;
      export function Row() { return <Text>{label()}</Text>; }
      const Gap = memo(() => <View />);`;
    expect(found(COMPONENT, text)).toEqual(['rule7-utils label', 'rule7-utils pad', 'rule4 Gap']);
    expect(found(SCREEN, `function noticeFor() {}\nexport function ListsScreen() { return <View />; }`)).toEqual([
      'rule7-utils noticeFor',
    ]);
  });

  it('leaves a hook in one to Rule 3', () => {
    expect(found(COMPONENT, 'export const useRow = () => 1;')).toEqual(['rule3-hook useRow']);
  });

  it('passes the same functions in a utils.ts, a utils.tsx, App.tsx and any module', () => {
    const helpers = "export function label() { return 'row'; }\nexport const rows = () => <View />;";
    expect(found('src/components/Row/utils.ts', helpers)).toEqual([]);
    expect(found('src/components/Row/utils.tsx', helpers)).toEqual([]);
    expect(found('App.tsx', `function label() {}\nexport default function App() { return <View />; }`)).toEqual([]);
    expect(found(MODULE, helpers)).toEqual([]);
    expect(found('supabase/functions/chat/index.ts', helpers)).toEqual([]);
  });
});

describe('layout', () => {
  const row = 'export function Row() { return <View />; }';

  it('fails a component outside a folder', () => {
    expect(found('src/components/Row.tsx', row)).toEqual(['layout Row']);
    expect(found('src/screens/Row.tsx', row)).toEqual(['layout Row']);
    expect(found('src/state/Row.tsx', row)).toEqual(['layout Row']);
  });

  it("passes a folder's index, and an icon of the one family that keeps a file each", () => {
    expect(found('src/components/Row/index.tsx', row)).toEqual([]);
    expect(found('src/components/icons/Row.tsx', row)).toEqual([]);
  });

  it('passes App.tsx, which stays at the root', () => {
    expect(found('App.tsx', 'export default function App() { return <View />; }')).toEqual([]);
  });

  it('passes a module with no component', () => {
    expect(found('src/components/assistantName.ts', "export const name = () => 'x';")).toEqual([]);
  });
});

describe('scope', () => {
  it('reads source and skips suites, declarations and the catalogs', () => {
    expect(inScope('src/lib/ago/index.ts')).toBe(true);
    expect(inScope('src/screens/ListsScreen/index.tsx')).toBe(true);
    expect(inScope('src/lib/ago/index.test.ts')).toBe(false);
    expect(inScope('src/lib/ago/pl.test.ts')).toBe(false);
    expect(inScope('src/screens/ListsScreen/index.test.tsx')).toBe(false);
    expect(inScope('src/env.d.ts')).toBe(false);
    expect(inScope('src/locales/en/messages.ts')).toBe(false);
  });
});

describe('the allow-list', () => {
  const violation = { file: MODULE, line: 3, rule: 'rule5', name: 'LIMIT' };
  const entry = { file: MODULE, rule: 'rule5', name: 'LIMIT', reason: 'baseline' };

  it('passes a listed breach and reports one that is not', () => {
    expect(compare([violation], [entry])).toEqual({ fresh: [], stale: [], unreasoned: [] });
    expect(compare([violation], [])).toEqual({ fresh: [violation], stale: [], unreasoned: [] });
  });

  it('matches on the file as well as the name', () => {
    const elsewhere = { ...violation, file: 'src/lib/other.ts' };
    expect(compare([elsewhere], [entry]).fresh).toEqual([elsewhere]);
  });

  it('calls an entry stale when nothing matches it, so the list can only shrink', () => {
    expect(compare([], [entry]).stale).toEqual([entry]);
  });

  it('calls a repeated entry stale', () => {
    expect(compare([violation], [entry, entry]).stale).toEqual([entry]);
  });

  it('refuses an entry with no reason', () => {
    const silent = { file: MODULE, rule: 'rule5', name: 'LIMIT' };
    expect(compare([violation], [silent]).unreasoned).toEqual([silent]);
    expect(compare([violation], [{ ...entry, reason: '  ' }]).unreasoned).toHaveLength(1);
  });
});
