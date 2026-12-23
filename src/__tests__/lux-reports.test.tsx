import React, { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { AsciiAlert } from "../components/AsciiAlert";
import { AsciiCalendar } from "../components/AsciiCalendar";
import { AsciiCombobox } from "../components/AsciiCombobox";
import { AsciiCommandPalette } from "../components/AsciiCommandPalette";
import { AsciiContextMenu } from "../components/AsciiContextMenu";
import { AsciiDataTable } from "../components/AsciiDataTable";
import { AsciiDatePicker } from "../components/AsciiDatePicker";
import { AsciiDropdownMenu } from "../components/AsciiDropdownMenu";
import { AsciiGauge } from "../components/AsciiGauge";
import { AsciiInputOTP } from "../components/AsciiInputOTP";
import { AsciiMenubar } from "../components/AsciiMenubar";
import { AsciiSelect } from "../components/AsciiSelect";
import { AsciiTable } from "../components/AsciiTable";
import { AsciiTabs } from "../components/AsciiTabs";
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

describe("AsciiDataTable sorting", () => {
  const sorted = (values: string[]) => {
    const { container, unmount } = render(
      <AsciiDataTable
        columns={[{ key: "value", header: "VALUE", width: 24, sortable: true }]}
        data={values.map((value) => ({ id: value, value }))}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /sort by value/i }));
    const text = container.textContent ?? "";
    const order = [...values].sort((a, b) => text.indexOf(a) - text.indexOf(b));
    unmount();
    return order;
  };

  test("names that end in numbers sort as text", () => {
    expect(sorted(["us-east-1", "eu-west-1", "us-west-2", "ap-southeast"])).toEqual(
      ["ap-southeast", "eu-west-1", "us-east-1", "us-west-2"]
    );
    expect(sorted(["web-02", "node-12", "db-01"])).toEqual(["db-01", "node-12", "web-02"]);
  });

  test("written dates still sort by time", () => {
    expect(sorted(["2026-10-02", "2025-12-31T10:00:00Z"])).toEqual(["2025-12-31T10:00:00Z", "2026-10-02"]);
    expect(sorted(["Apr 2, 2026", "Jan 5, 2026", "Dec 1, 2025"])).toEqual(["Dec 1, 2025", "Jan 5, 2026", "Apr 2, 2026"]);
    expect(sorted(["2 April 2026", "15 January 2026"])).toEqual(["15 January 2026", "2 April 2026"]);
    expect(sorted(["2/1/2026", "12/1/2025"])).toEqual(["12/1/2025", "2/1/2026"]);
  });
});

test("AsciiCombobox lists its options on consecutive lines", async () => {
  render(<AsciiCombobox options={[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]} />);
  await userEvent.click(screen.getByRole("combobox"));
  const list = screen.getByRole("listbox");
  const between = Array.from(list.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent === "\n");
  expect(screen.getAllByRole("option")).toHaveLength(2);
  expect(between).toHaveLength(0);
});

test("AsciiTabs moves keyboard focus with the selected tab", async () => {
  function Harness() {
    const [active, setActive] = useState("a");
    const tabs = ["a", "b", "c"].map((key) => ({ key, label: `Tab ${key}`, content: `Panel ${key}` }));
    return <AsciiTabs tabs={tabs} activeKey={active} onTabChange={setActive} />;
  }
  render(<Harness />);
  await userEvent.click(screen.getByRole("tab", { name: /Tab a/ }));
  for (const [key, label] of [["{ArrowRight}", "b"], ["{ArrowRight}", "c"], ["{ArrowRight}", "a"], ["{ArrowLeft}", "c"], ["{Home}", "a"], ["{End}", "c"]]) {
    await userEvent.keyboard(key);
    const tab = screen.getByRole("tab", { name: new RegExp(`Tab ${label}`) });
    expect(tab).toHaveFocus();
    expect(tab).toHaveAttribute("aria-selected", "true");
  }
});

test("AsciiCommandPalette filters as you type and keeps the highlighted command", async () => {
  const selected: string[] = [];
  function Harness() {
    const [open, setOpen] = useState(false);
    const [, redraw] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>open</button>
        <button type="button" onClick={() => redraw((count) => count + 1)}>redraw</button>
        <AsciiCommandPalette
          open={open}
          onClose={() => setOpen(false)}
          onSelect={(key) => selected.push(key)}
          items={[{ key: "deploy", label: "Deploy" }, { key: "scale", label: "Scale Service" }, { key: "logs", label: "View Logs" }]}
        />
      </>
    );
  }
  render(<Harness />);
  await userEvent.click(screen.getByText("open"));
  await waitFor(() => expect(screen.getByRole("combobox")).toHaveFocus());
  await userEvent.keyboard("scale");
  expect(screen.getByRole("combobox")).toHaveValue("scale");
  expect(screen.getAllByRole("option")).toHaveLength(1);
  await userEvent.clear(screen.getByRole("combobox"));
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  expect(screen.getByRole("option", { name: /View Logs/ })).toHaveAttribute("aria-selected", "true");
  fireEvent.click(screen.getByText("redraw"));
  expect(screen.getByRole("combobox")).toHaveFocus();
  expect(screen.getByRole("option", { name: /View Logs/ })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  expect(selected).toEqual(["logs"]);
  await userEvent.click(screen.getByText("open"));
  expect(screen.getByRole("combobox")).toHaveValue("");
  expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
});

test("menus move the highlighted item with the arrow keys", async () => {
  const items = ["One", "Two", "Three"].map((label) => ({ key: label, label }));
  const dropdown = render(<AsciiDropdownMenu trigger="Menu" items={items} onSelect={() => {}} />);
  await userEvent.click(screen.getByRole("button"));
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: /Three/ }).className).toMatch(/active/);
  dropdown.unmount();
  render(<AsciiContextMenu items={items} onSelect={() => {}}><span>area</span></AsciiContextMenu>);
  fireEvent.contextMenu(screen.getByText("area"));
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: /Three/ }).className).toMatch(/active/);
});

test("AsciiSelect draws its three lines at the same width", async () => {
  render(<AsciiSelect width={24} value="production" options={[{ value: "production", label: "production" }]} />);
  const widths = () => screen.getByRole("button").textContent!.split("\n").map((line) => line.length);
  expect(widths()).toEqual([24, 24, 24]);
  await userEvent.click(screen.getByRole("button"));
  expect(widths()).toEqual([24, 24, 24]);
});

test.each([[2.1, "2.1"], [67, "67"], [0.1 + 0.2, "0.3"], [99.999, "100"], [-1.25, "-1.25"], [1e-7, "0"]])("AsciiGauge shows %s as %s", (value, shown) => {
  render(<AsciiGauge value={value} min={-2} max={100} width={30} />);
  const lines = screen.getByRole("meter").textContent!.split("\n");
  expect(lines[lines.length - 2].slice(1, -1).trim()).toBe(shown);
  expect(new Set(lines.map((line) => line.length))).toEqual(new Set([30]));
});
