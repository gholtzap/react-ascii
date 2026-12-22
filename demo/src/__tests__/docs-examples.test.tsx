import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ts from "typescript";
import { expect, it } from "vitest";
import { docsComponents } from "../docsCatalog";
import { docsRecipes } from "../docsRecipes";
import { IndexView } from "../nonDashboardViews";

const snippets = [
  ...docsComponents.flatMap((component) => component.examples.map((example) => ({ name: component.name, code: example.code }))),
  ...docsRecipes.map((recipe) => ({ name: recipe.title, code: recipe.code })),
].filter((snippet) => snippet.code.startsWith("<"));

it("every docs example uses props that its components accept", () => {
  const parse = (code: string) => ts.createSourceFile("x.tsx", code, ts.ScriptTarget.ESNext, true, ts.ScriptKind.TSX);
  const file = path.resolve(__dirname, "docs-examples.generated.tsx");
  const components = new Set<string>();
  const values = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) {
      const isName = ts.isJsxAttribute(node.parent) || (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node);
      if (/^Ascii/.test(node.text)) components.add(node.text);
      else if (!isName && !ts.isParameter(node.parent)) values.add(node.text);
    }
    ts.forEachChild(node, visit);
  };
  const bodies = snippets.map(({ code }) => `(<>${code}</>);`);
  bodies.forEach((body) => visit(parse(body)));
  values.delete("event");
  values.delete("");
  const source = [
    `import React from "react";`,
    `import { ${[...components].join(", ")} } from "../../../src/index";`,
    ...[...values].map((name) => `declare const ${name}: any;`),
    ...bodies,
  ].join("\n");
  const options: ts.CompilerOptions = {
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, getSourceFile, readFile } = host;
  host.fileExists = (name) => name === file || fileExists(name);
  host.readFile = (name) => (name === file ? source : readFile(name));
  host.getSourceFile = (name, version) =>
    name === file ? ts.createSourceFile(name, source, version, true, ts.ScriptKind.TSX) : getSourceFile(name, version);
  const program = ts.createProgram([file], options, host);
  const problems = ts
    .getPreEmitDiagnostics(program, program.getSourceFile(file))
    .map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, " "));
  expect(snippets.length).toBeGreaterThan(10);
  expect(problems).toEqual([]);
}, 60000);

it("the alphabetical component list is in order and still filters", () => {
  const { container } = render(<IndexView />);
  const names = () => within(container.querySelector<HTMLElement>(".index-alpha-list")!).getAllByRole("row").slice(1).map((row) => row.firstElementChild!.textContent!);
  expect(names().length).toBeGreaterThan(50);
  expect(names()).toEqual([...names()].sort((left, right) => left.localeCompare(right)));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "calendar" } });
  expect(names()).toContain("AsciiCalendar");
});
