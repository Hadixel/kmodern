# 06: Improving card-transfer payment details

**What to build:** A shopper completing a card-transfer Order can quickly understand that they must send a receipt to support and can read and copy the full card and IBAN details on a phone.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] The instruction to send the payment receipt or tracking number to support is visually prominent and bold.
- [ ] Card and IBAN values remain legible and contained within their cards at narrow phone widths.
- [ ] LTR account values preserve their order and wrap safely rather than causing horizontal page overflow.
- [ ] Existing copy controls still copy the exact account values.
- [ ] The page does not imply a file-upload flow; receipt submission remains through the existing support channels.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `1d6a76b`, merged `419f210`; checkout emphasis `be738f2`). Card/IBAN markup has one home in `transfer-account-details.tsx`, used by checkout and the order page; values are LTR, contained and wrapping inside their cards, and the copy controls still copy the exact digits/IBAN. The instruction to send the receipt/tracking number to support is bold and prominent on both the checkout and order surfaces. No upload flow is implied. `transfer-account-details.test.ts` and `order-payment-details.test.ts` cover it.
