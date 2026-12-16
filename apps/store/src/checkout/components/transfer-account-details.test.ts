import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/copy-button", () => ({
  CopyButton: ({ value, label }: { value: string; label: string }) =>
    React.createElement("button", { type: "button", "data-copy-value": value }, label),
}));

import { TransferAccountDetails } from "./transfer-account-details";

describe("card-transfer account details", () => {
  it("keeps complete LTR account values readable with their copy controls", () => {
    const cardNumber = "6037991234567890";
    const iban = "IR570600561170009820151001";
    const html = renderToStaticMarkup(
      React.createElement(TransferAccountDetails, { cardNumber, iban }),
    );

    expect(html).toContain("6037-9912-3456-7890");
    expect(html).toContain(iban);
    expect(html).toContain('dir="ltr"');
    expect(html).toMatch(/class="[^"]*min-w-0/);
    expect(html).toMatch(/class="[^"]*break-all/);
    expect(html).toContain("کپی شماره کارت");
    expect(html).toContain("کپی شماره شبا");
  });

  it("copies the exact account values", () => {
    const html = renderToStaticMarkup(
      React.createElement(TransferAccountDetails, {
        cardNumber: "6037991234567890",
        iban: "IR570600561170009820151001",
      }),
    );

    expect(html).toContain('data-copy-value="6037991234567890"');
    expect(html).toContain('data-copy-value="IR570600561170009820151001"');
  });
});
