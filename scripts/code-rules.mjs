#!/usr/bin/env node
/**
 * Holds the code to the rules in ai/kb/entries/coding-rules.md. Prints `<file>:<line> <rule> <name>`
 * for each breach that scripts/code-rules.allow.json does not list, and fails on any. `--report`
 * also prints the count per rule.
 *
 * Each entry in the allow-list says why its breach stays. One that no longer matches anything is an
 * error too, so the list can only shrink. There is no flag to regenerate it, on purpose: a breach
 * gets in by someone writing down a reason, never by a command.
 *
 * Reads the tree under the current directory, so a copy of the repo can be checked in place. Every
 * file is parsed alone, with no type information: the rules are about where code sits, not what it
 * means.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

const ALLOW_LIST = 'scripts/code-rules.allow.json';

/**
 * Rules 1, 2 and 5 read all of these. Rules 3 and 4 say "in the UI", so they stop at `isUi`. Rule 6
 * reads `CLASS_ROOT` alone, the folder the owner set it for. Rule 7 reads a component's `index.tsx`
 * alone, the scope the owner chose for it.
 */
const ROOTS = ['App.tsx', 'src', 'supabase/functions'];
const LOCALES = 'src/locales/';
const CLASS_ROOT = 'supabase/functions/chat/';

const HOOK = /^use[A-Z]/;
const UPPER_SNAKE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;

/** A render lambda may run this many lines. Past it, it is a component. */
const RENDER_LINES = 10;

/** What a screen or a provider leaves to its own hook. */
const STATE_HOOKS = new Set([
  'useState',
  'useRef',
  'useEffect',
  'useLayoutEffect',
  'useCallback',
  'useMemo',
  'useReducer',
]);

/** A screen's or a provider's own file. */
const SCREEN_OR_PROVIDER = /^src\/(screens\/[^/]+|state\/[^/]+Context)\/index\.tsx$/;
const ICON = /^src\/components\/icons\/[^/]+\.tsx$/;

/** Wrappers that leave the function inside them with the name they are assigned to. */
const NAME_KEEPING_CALLS = new Set(['useCallback', 'memo', 'forwardRef']);
const COMPONENT_WRAPPERS = new Set(['memo', 'forwardRef']);

const isUi = (file) => file === 'App.tsx' || file.startsWith('src/');

export const inScope = (file) =>
  /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith('.d.ts') && !file.startsWith(LOCALES);

const isFunction = (node) =>
  ts.isFunctionDeclaration(node) ||
  ts.isFunctionExpression(node) ||
  ts.isArrowFunction(node) ||
  ts.isMethodDeclaration(node);

const isComponentName = (name) => /^[A-Z]/.test(name) && /[a-z]/.test(name);

/** `useCallback` from `useCallback(…)` and from `React.useCallback(…)`. */
function calleeName(call) {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  return ts.isPropertyAccessExpression(callee) ? callee.name.text : null;
}

/** Past the casts and parentheses around an expression. */
function outsideCasts(node) {
  let outer = node.parent;
  while (ts.isParenthesizedExpression(outer) || ts.isAsExpression(outer) || ts.isSatisfiesExpression(outer)) {
    outer = outer.parent;
  }
  return outer;
}

/** The same, and past a condition choosing the expression, as in `onPress={ok ? () => … : undefined}`. */
function outsideChoices(node) {
  let outer = outsideCasts(node);
  while (ts.isConditionalExpression(outer) || ts.isBinaryExpression(outer)) outer = outsideCasts(outer);
  return outer;
}

/** The name a function is bound to, or `null` for a lambda at its call site or an object's member. */
function boundName(fn) {
  if (ts.isFunctionDeclaration(fn)) return fn.name?.text ?? null;
  if (ts.isMethodDeclaration(fn)) return null;
  const wrapper = outsideCasts(fn);
  const wrapped = ts.isCallExpression(wrapper) && NAME_KEEPING_CALLS.has(calleeName(wrapper));
  const holder = outsideCasts(wrapped ? wrapper : fn);
  return ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name) ? holder.name.text : null;
}

/** What a breach inside `fn` is filed under. */
function ownerName(fn) {
  return boundName(fn) ?? fn.name?.getText() ?? 'module';
}

function kindOf(fn) {
  const name = boundName(fn);
  if (name === null) return 'plain';
  if (HOOK.test(name)) return 'hook';
  return isComponentName(name) ? 'component' : 'plain';
}

/** What to call a function that has no name of its own: `map`, `onPress`, or the value it computes. */
function labelOf(fn) {
  const bound = boundName(fn);
  if (bound) return bound;
  const outer = outsideChoices(fn);
  if (ts.isJsxExpression(outer) && ts.isJsxAttribute(outer.parent)) return outer.parent.name.getText();
  if (ts.isCallExpression(outer)) {
    if (outer.arguments.length === 0 && !calleeName(outer)) {
      const holder = outsideCasts(outer);
      return ts.isVariableDeclaration(holder) ? holder.name.getText() : 'iife';
    }
    return calleeName(outer) ?? 'lambda';
  }
  return 'lambda';
}

function holdsJsx(node) {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) return true;
  return ts.forEachChild(node, holdsJsx) ?? false;
}

function addBoundNames(binding, names) {
  if (ts.isIdentifier(binding)) names.add(binding.text);
  else for (const element of binding.elements) if (!ts.isOmittedExpression(element)) addBoundNames(element.name, names);
}

/** What `fn` itself declares, its parameters included, and not what the functions inside it do. */
function namesDeclaredIn(fn) {
  const names = new Set();
  for (const parameter of fn.parameters) addBoundNames(parameter.name, names);
  const visit = (node) => {
    if (ts.isVariableDeclaration(node)) addBoundNames(node.name, names);
    if (ts.isFunctionDeclaration(node) && node.name) names.add(node.name.text);
    if (!isFunction(node)) ts.forEachChild(node, visit);
  };
  if (fn.body) ts.forEachChild(fn.body, visit);
  return names;
}

/** Whether an identifier reads a binding, as opposed to naming a property or a JSX attribute. */
function isRead(identifier) {
  const parent = identifier.parent;
  if (ts.isPropertyAccessExpression(parent)) return parent.expression === identifier;
  if (ts.isPropertyAssignment(parent) || ts.isJsxAttribute(parent)) return parent.name !== identifier;
  if (ts.isBindingElement(parent)) return parent.initializer === identifier;
  return true;
}

function readsAny(node, names) {
  if (ts.isTypeNode(node)) return false;
  let visible = names;
  if (isFunction(node)) {
    const own = namesDeclaredIn(node);
    visible = new Set([...names].filter((name) => !own.has(name)));
  }
  if (ts.isIdentifier(node) && visible.has(node.text) && isRead(node)) return true;
  return ts.forEachChild(node, (child) => readsAny(child, visible)) ?? false;
}

/** Whether `fn` reads anything declared by the functions around it: allowance A1's test. */
function closesOver(fn, enclosing) {
  const names = new Set(enclosing.flatMap((outer) => [...namesDeclaredIn(outer)]));
  return readsAny(fn, names);
}

/**
 * Pure data: literals, and containers of literals or of other constants. `known` is what the file
 * has already found constant, since a value built only from constants is a constant.
 */
function isPureData(expression, known) {
  const pure = (node) => isPureData(node, known);
  if (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isSatisfiesExpression(expression)) {
    return pure(expression.expression);
  }
  if (
    ts.isStringLiteralLike(expression) ||
    ts.isNumericLiteral(expression) ||
    ts.isRegularExpressionLiteral(expression) ||
    expression.kind === ts.SyntaxKind.TrueKeyword ||
    expression.kind === ts.SyntaxKind.FalseKeyword ||
    expression.kind === ts.SyntaxKind.NullKeyword
  ) {
    return true;
  }
  if (ts.isIdentifier(expression)) {
    return expression.text === 'undefined' || UPPER_SNAKE.test(expression.text) || known.has(expression.text);
  }
  if (ts.isPrefixUnaryExpression(expression)) return pure(expression.operand);
  if (ts.isBinaryExpression(expression)) return pure(expression.left) && pure(expression.right);
  if (ts.isTemplateExpression(expression)) return expression.templateSpans.every(({ expression: part }) => pure(part));
  if (ts.isSpreadElement(expression)) return pure(expression.expression);
  if (ts.isArrayLiteralExpression(expression)) return expression.elements.every(pure);
  if (ts.isObjectLiteralExpression(expression)) {
    return expression.properties.every((property) => {
      if (ts.isPropertyAssignment(property)) return pure(property.initializer);
      if (ts.isSpreadAssignment(property)) return pure(property.expression);
      return ts.isShorthandPropertyAssignment(property) && pure(property.name);
    });
  }
  if (ts.isPropertyAccessExpression(expression)) return pure(expression.expression);
  if (ts.isElementAccessExpression(expression)) {
    return pure(expression.expression) && pure(expression.argumentExpression);
  }
  if (ts.isNewExpression(expression) && /^(Set|Map)$/.test(expression.expression.getText())) {
    return (expression.arguments ?? []).every(pure);
  }
  return false;
}

/** Each module-level `const` the file holds, marked with whether Rule 5 counts it a constant. */
function moduleConsts(source) {
  const known = new Set();
  const consts = [];
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name)) continue;
      const name = declaration.name.text;
      const constant =
        UPPER_SNAKE.test(name) || (declaration.initializer !== undefined && isPureData(declaration.initializer, known));
      if (constant) known.add(name);
      consts.push({ declaration, name, constant });
    }
  }
  return consts;
}

const isTypeDeclaration = (node) =>
  ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node);

const isImportOrExport = (node) => ts.isImportDeclaration(node) || ts.isExportDeclaration(node);

const holdsOnlyTypes = (source) =>
  source.statements.every((statement) => isImportOrExport(statement) || isTypeDeclaration(statement));

/** Types may sit beside the constants: Rule 2 sees to those, and they do not make this code. */
function holdsOnlyConstants(source) {
  const constants = new Set(moduleConsts(source).filter(({ constant }) => constant).map(({ declaration }) => declaration));
  return source.statements.every(
    (statement) =>
      isImportOrExport(statement) ||
      isTypeDeclaration(statement) ||
      (ts.isVariableStatement(statement) &&
        statement.declarationList.declarations.every((declaration) => constants.has(declaration))),
  );
}

/** The function a module-level statement declares, whatever it is wrapped in, with its name. */
function moduleFunctions(source) {
  const found = [];
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) found.push({ name: statement.name.text, fn: statement });
    if (!ts.isVariableStatement(statement)) continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !initializer) continue;
      const wrapped = ts.isCallExpression(initializer) && COMPONENT_WRAPPERS.has(calleeName(initializer));
      const fn = wrapped ? initializer.arguments[0] : initializer;
      if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) found.push({ name: name.text, fn });
    }
  }
  return found;
}

function hasTypeLiteral(node) {
  return ts.isTypeLiteralNode(node) || (ts.forEachChild(node, hasTypeLiteral) ?? false);
}

/** The folder's name for an `index`, otherwise the file's. */
function moduleName(file) {
  const stem = path.posix.basename(file).replace(/\.tsx?$/, '');
  return stem === 'index' ? path.posix.basename(path.posix.dirname(file)) : stem;
}

/** The breaches of Rule 1's function forms, and of `themedStyles`, found by walking the whole file. */
function walkBody(source, file, report) {
  const stateful = SCREEN_OR_PROVIDER.test(file);
  const lineCount = (node) =>
    source.getLineAndCharacterOfPosition(node.getEnd()).line -
    source.getLineAndCharacterOfPosition(node.getStart()).line +
    1;

  const checkNested = (fn, enclosing) => {
    const owner = enclosing[0];
    const name = `${ownerName(owner)}.${labelOf(fn)}`;
    if (fn.body && lineCount(fn) > RENDER_LINES && holdsJsx(fn.body)) return report(fn, 'rule1-render', name);
    if (boundName(fn)) {
      const kind = kindOf(owner);
      if (kind !== 'hook' || !closesOver(fn, enclosing)) report(fn, 'rule1-named', name);
      return;
    }
    const outer = outsideChoices(fn);
    const inJsxProp = ts.isJsxExpression(outer) && ts.isJsxAttribute(outer.parent);
    if (inJsxProp && ts.isBlock(fn.body) && fn.body.statements.length > 1 && !holdsJsx(fn.body)) {
      report(fn, 'rule1-lambda', name);
    }
  };

  const visit = (node, enclosing) => {
    if (isFunction(node) && enclosing.length > 0) checkNested(node, enclosing);
    if (ts.isCallExpression(node)) {
      const callee = calleeName(node);
      if (stateful && STATE_HOOKS.has(callee)) {
        report(node, 'rule1-state', `${enclosing[0] ? ownerName(enclosing[0]) : 'module'}.${callee}`);
      }
      if (callee === 'themedStyles' && isUi(file) && path.posix.basename(file) !== 'styles.ts') {
        const holder = outsideCasts(node);
        report(node, 'rule3-styles', ts.isVariableDeclaration(holder) ? holder.name.getText() : 'themedStyles');
      }
    }
    const within = isFunction(node) ? [...enclosing, node] : enclosing;
    ts.forEachChild(node, (child) => visit(child, within));
  };
  visit(source, []);
}

function checkTypes(source, file, report, components) {
  if (path.posix.basename(file) === 'types.ts' || holdsOnlyTypes(source)) return;
  const visit = (node) => {
    if (isTypeDeclaration(node)) report(node, 'rule2-type', node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  for (const { name, fn } of components) {
    const props = fn.parameters[0]?.type;
    if (props && hasTypeLiteral(props)) report(fn, 'rule2-props', name);
  }
}

/**
 * Rules 3, 4 and 7, and the layout. Rule 7: a component's `index.tsx` keeps its components, and every
 * other function in it lives in `utils.ts` beside it (`utils.tsx` when one returns JSX). A hook there
 * is Rule 3's breach, so it is not reported twice.
 */
function checkUi(file, report, functions, components) {
  if (file.endsWith('.tsx')) {
    for (const { name, fn } of functions) if (HOOK.test(name)) report(fn, 'rule3-hook', name);
  }
  if (path.posix.basename(file) === 'index.tsx') {
    for (const { name, fn } of functions) {
      if (!isComponentName(name) && !HOOK.test(name)) report(fn, 'rule7-utils', name);
    }
  }
  const main = components.find(({ name }) => name === moduleName(file)) ?? components[0];
  for (const component of components) {
    if (component !== main) report(component.fn, 'rule4', component.name);
  }
  const placed = path.posix.basename(file) === 'index.tsx' || ICON.test(file);
  if (file.startsWith('src/') && file.endsWith('.tsx') && main && !placed) report(main.fn, 'layout', moduleName(file));
}

function checkConstants(source, file, report) {
  if (path.posix.basename(file) === 'constants.ts' || holdsOnlyConstants(source)) return;
  for (const { declaration, name, constant } of moduleConsts(source)) {
    if (constant) report(declaration, 'rule5', name);
  }
}

/** A class's own name, or the one it is assigned to. */
function className(node) {
  if (node.name) return node.name.text;
  const holder = outsideCasts(node);
  return ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name) ? holder.name.text : 'class';
}

const isExported = (statement) =>
  ts.canHaveModifiers(statement) &&
  (ts.getModifiers(statement) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);

/** What a module-level statement exports, past types: Rule 2 already moves those. */
function exportedNames(statement) {
  if (ts.isExportAssignment(statement)) return ['default'];
  if (ts.isExportDeclaration(statement)) {
    const clause = statement.exportClause;
    if (statement.isTypeOnly) return [];
    if (!clause) return ['*'];
    if (ts.isNamespaceExport(clause)) return [clause.name.text];
    return clause.elements.filter((element) => !element.isTypeOnly).map((element) => element.name.text);
  }
  if (!isExported(statement) || isTypeDeclaration(statement)) return [];
  if (!ts.isVariableStatement(statement)) return [statement.name?.text ?? 'default'];
  const names = new Set();
  for (const declaration of statement.declarationList.declarations) addBoundNames(declaration.name, names);
  return [...names];
}

/**
 * Rule 6: a class is declared at module level in a file named for it, which exports nothing else.
 * Helpers the class keeps to itself stay beside it.
 */
function checkClasses(source, file, report) {
  if (!file.startsWith(CLASS_ROOT)) return;
  const stem = path.posix.basename(file).replace(/\.tsx?$/, '');
  const own = source.statements.find((statement) => ts.isClassDeclaration(statement) && statement.name?.text === stem);
  const visit = (node) => {
    if (ts.isClassLike(node) && node !== own) report(node, 'rule6-class', className(node));
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (!own) return;
  for (const statement of source.statements) {
    if (statement !== own) for (const name of exportedNames(statement)) report(statement, 'rule6-export', name);
  }
}

/**
 * Every breach in one file, in source order, as `{ file, line, rule, name }`. A name carries no line
 * number, so an entry survives the code above it changing. A repeat takes an ordinal instead, so
 * that a third `useState` is a new breach even while two are listed.
 */
export function violationsIn(file, text) {
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const found = [];
  const report = (node, rule, name) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    found.push({ file, line: line + 1, rule, name });
  };

  const functions = moduleFunctions(source);
  const components = functions.filter(({ name }) => isComponentName(name));
  walkBody(source, file, report);
  checkTypes(source, file, report, components);
  checkConstants(source, file, report);
  checkClasses(source, file, report);
  if (isUi(file)) checkUi(file, report, functions, components);

  const seen = new Map();
  return found
    .sort((a, b) => a.line - b.line)
    .map((violation) => {
      const key = `${violation.rule} ${violation.name}`;
      const count = (seen.get(key) ?? 0) + 1;
      seen.set(key, count);
      return count === 1 ? violation : { ...violation, name: `${violation.name}#${count}` };
    });
}

const keyOf = ({ file, rule, name }) => `${file} ${rule} ${name}`;

/** Sorts breaches against the allow-list: which are `fresh`, and which entries are `stale` or `unreasoned`. */
export function compare(violations, allowList) {
  const listed = new Set(allowList.map(keyOf));
  const found = new Set(violations.map(keyOf));
  const used = new Set();
  const stale = allowList.filter((entry) => {
    const key = keyOf(entry);
    const repeat = used.has(key);
    used.add(key);
    return repeat || !found.has(key);
  });
  return {
    fresh: violations.filter((violation) => !listed.has(keyOf(violation))),
    stale,
    unreasoned: allowList.filter(({ reason }) => !reason?.trim()),
  };
}

/** Every file in scope under `root`, as a sorted path relative to it. */
function sourceFiles(root) {
  const files = [];
  const walk = (entry) => {
    const absolute = path.join(root, entry);
    if (!existsSync(absolute)) return;
    if (entry.endsWith('.tsx') || entry.endsWith('.ts')) {
      if (inScope(entry)) files.push(entry);
      return;
    }
    for (const child of readdirSync(absolute, { withFileTypes: true })) {
      if (child.isDirectory() || /\.tsx?$/.test(child.name)) walk(path.posix.join(entry, child.name));
    }
  };
  ROOTS.forEach(walk);
  return files.sort();
}

function printReport(violations, allowList) {
  const rules = [...new Set(violations.map(({ rule }) => rule))].sort();
  const reasons = new Map(allowList.map((entry) => [keyOf(entry), entry.reason]));
  const count = (rule, matches) => violations.filter((v) => v.rule === rule && matches(v)).length;
  console.log('rule             src  supabase  baseline');
  for (const rule of rules) {
    const ui = count(rule, ({ file }) => isUi(file));
    const edge = count(rule, ({ file }) => !isUi(file));
    const baseline = count(rule, (violation) => reasons.get(keyOf(violation)) === 'baseline');
    console.log(`${rule.padEnd(14)} ${String(ui).padStart(5)} ${String(edge).padStart(9)} ${String(baseline).padStart(9)}`);
  }
  console.log('');
}

function main() {
  const root = process.cwd();
  const violations = sourceFiles(root).flatMap((file) => violationsIn(file, readFileSync(path.join(root, file), 'utf8')));
  const allowPath = path.join(root, ALLOW_LIST);
  const allowList = existsSync(allowPath) ? JSON.parse(readFileSync(allowPath, 'utf8')) : [];
  if (process.argv.includes('--report')) printReport(violations, allowList);

  const { fresh, stale, unreasoned } = compare(violations, allowList);
  for (const { file, line, rule, name } of fresh) console.log(`${file}:${line} ${rule} ${name}`);
  for (const { file, rule, name } of stale) console.log(`${ALLOW_LIST}: stale, delete it: ${file} ${rule} ${name}`);
  for (const { file, rule, name } of unreasoned) console.log(`${ALLOW_LIST}: no reason: ${file} ${rule} ${name}`);

  const failures = fresh.length + stale.length + unreasoned.length;
  const baseline = allowList.filter(({ reason }) => reason === 'baseline').length;
  console.log(`rules:check: ${failures} to fix, ${baseline} baseline entries left, ${allowList.length} listed in all`);
  process.exitCode = failures > 0 ? 1 : 0;
}

if (path.basename(process.argv[1] ?? '') === 'code-rules.mjs') main();
