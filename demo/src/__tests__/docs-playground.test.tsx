import { fireEvent, render, screen } from "@testing-library/react";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { DocsView } from "../docsView";

function compiledProps(code: string) {
  const output = ts.transpileModule(`result = ${code};`, {
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ESNext },
  });
  expect(output.diagnostics).toEqual([]);
  const React = {
    createElement: (_type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) => ({ ...props, children }),
  };
  const names = ["AsciiButton", "AsciiInput", "AsciiAlert", "AsciiBadge", "value", "setValue"];
  return new Function("React", ...names, `let result; ${output.outputText}; return result;`)(React) as Record<string, unknown>;
}

function generated(component: string, field: string, value: string) {
  render(<DocsView />);
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`<${component} />`) }));
  fireEvent.change(screen.getByLabelText(field), { target: { value } });
  return (screen.getByLabelText("editable example:") as HTMLTextAreaElement).value;
}

const awkward = ['Say "hi" now', "C:\\temp", "a &amp; b", "if (a < b) { go }"];

describe("docs playground JSX", () => {
  it.each(awkward)("keeps the button label %s", (text) => {
    expect(compiledProps(generated("AsciiButton", "label:", text)).label).toBe(text);
  });

  it.each(awkward)("keeps the input placeholder %s", (text) => {
    expect(compiledProps(generated("AsciiInput", "placeholder:", text)).placeholder).toBe(text);
  });

  it.each(awkward)("keeps the alert message %s", (text) => {
    expect(compiledProps(generated("AsciiAlert", "message:", text)).children).toEqual([text]);
  });

  it.each(awkward)("keeps the badge text %s", (text) => {
    expect(compiledProps(generated("AsciiBadge", "label:", text)).children).toEqual([text]);
  });

  it("leaves simple values as plain JSX", () => {
    expect(generated("AsciiButton", "label:", "Deploy now")).toContain('label="Deploy now"');
  });
});
