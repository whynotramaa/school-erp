import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';

const files = globSync(['src/**/*.{ts,tsx,css}', 'scripts/**/*.ts', 'tests/**/*.ts', 'public/*.js', '*.config.{ts,mjs}']);

function commentLines(file: string): number[] {
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.css')) return [...text.matchAll(/\/\*/g)].map((match) => text.slice(0, match.index).split('\n').length);
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : undefined);
  const found = new Set<number>();
  const visit = (node: ts.Node): void => {
    if (node.kind === ts.SyntaxKind.JsxText) return;
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? []),
    ];
    for (const range of ranges) found.add(source.getLineAndCharacterOfPosition(range.pos).line + 1);
    node.getChildren(source).forEach(visit);
  };
  visit(source);
  return [...found];
}

const problems = files.flatMap((file) => commentLines(file).map((line) => `${file}:${line}`));
if (problems.length > 0) {
  process.stderr.write(`Remove these comments:\n${problems.join('\n')}\n`);
  process.exitCode = 1;
}
