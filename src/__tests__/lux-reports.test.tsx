import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { AsciiAlert } from "../components/AsciiAlert";
import { AsciiCalendar } from "../components/AsciiCalendar";
import { AsciiDatePicker } from "../components/AsciiDatePicker";
import { AsciiInputOTP } from "../components/AsciiInputOTP";
import { AsciiMenubar } from "../components/AsciiMenubar";
import { AsciiTable } from "../components/AsciiTable";
import { AsciiTerminal } from "../components/AsciiTerminal";

describe("AsciiInputOTP", () => {
  function Harness({ initial }: { initial: string }) {
    const [value, setValue] = useState(initial);
    return (
      <>
        <AsciiInputOTP value={value} onChange={setValue} />
        <output>{value}</output>
        <button type="button" onClick={() => setValue("")}>reset</button>
      </>
    );
  }
  const cells = () => screen.getAllByRole("textbox").map((cell) => (cell as HTMLInputElement).value);

  test("deleting a middle character leaves the others in place", () => {
    render(<Harness initial="123456" />);
    fireEvent.change(screen.getByLabelText("Digit 3"), { target: { value: "" } });
    expect(cells()).toEqual(["1", "2", "", "4", "5", "6"]);
    expect(screen.getByRole("status")).toHaveTextContent(/^12456$/);
    fireEvent.change(screen.getByLabelText("Digit 3"), { target: { value: "9" } });
    expect(cells().join("")).toBe("129456");
    expect(screen.getByRole("status")).toHaveTextContent(/^129456$/);
  });

  test("shows the parent's value when it changes", () => {
    render(<Harness initial="123456" />);
    fireEvent.change(screen.getByLabelText("Digit 3"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "reset" }));
    expect(cells().join("")).toBe("");
  });
});

describe("AsciiTerminal clear", () => {
  const clear = async () => {
    await userEvent.type(screen.getByRole("textbox"), "clear{Enter}");
  };

  test("removes the lines the terminal started with", async () => {
    render(<AsciiTerminal initialLines={["Welcome", "Type help"]} />);
    await clear();
    expect(screen.getByRole("log")).not.toHaveTextContent("Welcome");
    await userEvent.type(screen.getByRole("textbox"), "status{Enter}");
    expect(screen.getByRole("log")).toHaveTextContent("$ status");
  });

  test("keeps showing streamed lines that arrive later", async () => {
    const { rerender } = render(<AsciiTerminal streamLines={["one", "two", "three"]} />);
    await clear();
    rerender(<AsciiTerminal streamLines={["one", "two", "three", "four"]} />);
    expect(screen.getByRole("log")).not.toHaveTextContent("three");
    expect(screen.getByRole("log")).toHaveTextContent("four");
    rerender(<AsciiTerminal streamLines={["three", "four", "five"]} />);
    expect(screen.getByRole("log")).not.toHaveTextContent("three");
    expect(screen.getByRole("log")).toHaveTextContent("five");
    rerender(<AsciiTerminal streamLines={["seven", "eight", "nine"]} />);
    expect(screen.getByRole("log")).toHaveTextContent("seven");
  });
});

describe("month grids", () => {
  const february = new Date(2026, 1, 14);

  test.each([24, 28, 30, 36])("date picker rows are all %i characters wide", (width) => {
    render(<AsciiDatePicker value={february} width={width} />);
    const rows = Array.from(screen.getByRole("group").firstElementChild!.children).map((row) => row.textContent!);
    expect(rows.map((row) => row.length)).toEqual(rows.map(() => width));
  });

  test("date picker days sit under their weekday", () => {
    render(<AsciiDatePicker value={february} />);
    const rows = Array.from(screen.getByRole("group").firstElementChild!.children).map((row) => row.textContent!);
    const header = rows.find((row) => row.includes("Su"))!;
    const selected = rows.find((row) => row.includes(">14"))!;
    expect(selected.indexOf("14")).toBe(header.indexOf("Sa"));
  });

  test("calendar days sit under their weekday", () => {
    const { container } = render(<AsciiCalendar value={february} />);
    const rows = container.textContent!.split("\n");
    const header = rows.find((row) => row.includes("Su"))!;
    const selected = rows.find((row) => row.includes(">14"))!;
    expect(selected.indexOf("14")).toBe(header.indexOf("Sa"));
  });
});

test("a table marks text that does not fit its column", () => {
  const { container } = render(
    <AsciiTable
      columns={[{ key: "status", header: "STATUS", width: 10 }]}
      data={[{ status: "starting now" }, { status: "eight ch" }]}
    />
  );
  const drawn = container.querySelector("[aria-hidden]")!.textContent!;
  expect(drawn).toContain("│ startin… │");
  expect(drawn).toContain("│ eight ch │");
});

test("an open menu has no blank rows", async () => {
  render(
    <AsciiMenubar
      menus={[{ key: "file", label: "File", items: [{ key: "new", label: "New" }, { key: "s", label: "", separator: true }, { key: "quit", label: "Quit" }] }]}
      onSelect={() => {}}
    />
  );
  await userEvent.click(screen.getByRole("button", { name: "File" }));
  for (const item of screen.getAllByRole("menuitem"))
    expect(item.nextSibling?.textContent?.startsWith("\n")).not.toBe(true);
});

describe("AsciiAlert", () => {
  const message = "Disk usage on db-01 reached 91 percent, expand the volume before writes stop";

  test("wraps a long message inside the box instead of dropping its end", () => {
    render(<AsciiAlert variant="warning" width={52}>{message}</AsciiAlert>);
    const lines = screen.getByRole("alert").textContent!.split("\n");
    expect(lines).toHaveLength(4);
    expect(new Set(lines.map((line) => line.length))).toEqual(new Set([52]));
    expect(lines.slice(1, -1).map((line) => line.slice(6, -1).trim()).join(" ")).toBe(message);
  });

  test("keeps a short message on one line", () => {
    render(<AsciiAlert width={20}>Saved</AsciiAlert>);
    expect(screen.getByRole("status").textContent!.split("\n")[1]).toBe("│ [i] Saved        │");
  });
});
