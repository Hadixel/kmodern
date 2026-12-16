import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/copy-button", () => ({
  CopyButton: ({ value, label }: { value: string; label: string }) =>
    React.createElement("button", { type: "button", "data-copy-value": value }, label),
}));

import { TransferAccountDetails } from "./transfer-account-details";

/* The value cells, in document order: the card first, then the IBAN. */
function valueCells(markup: string): Array<{ className: string; text: string }> {
  return Array.from(markup.matchAll(/<div class="([^"]*)" dir="ltr">([\s\S]*?)<\/div>/g)).map(
    (match) => ({ className: match[1], text: match[2] }),
  );
}

describe("card-transfer account details", () => {
  it("keeps complete LTR account values readable with their copy controls", () => {
    const cardNumber = "6037991234567890";
    const iban = "IR570600561170009820151001";
    const markup = renderToStaticMarkup(
      React.createElement(TransferAccountDetails, { cardNumber, iban }),
    );

    const cells = valueCells(markup);
    expect(cells).toHaveLength(2);
    expect(cells[0].text).toBe("6037-9912-3456-7890");
    expect(cells[1].text).toBe(iban);

    /* CSS-only seam: without a browser harness, "the value stays inside its card" is the value
       cell's own wrapping rule. One assertion, not the whole declaration. */
    expect(cells.every((cell) => cell.className.includes("break-all"))).toBe(true);

    expect(markup).toContain("کپی شماره کارت");
    expect(markup).toContain("کپی شماره شبا");
  });

  it("copies the exact account values", () => {
    const markup = renderToStaticMarkup(
      React.createElement(TransferAccountDetails, {
        cardNumber: "6037991234567890",
        iban: "IR570600561170009820151001",
      }),
    );

    expect(markup).toContain('data-copy-value="6037991234567890"');
    expect(markup).toContain('data-copy-value="IR570600561170009820151001"');
  });
});
