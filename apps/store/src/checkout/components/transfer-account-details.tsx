import { digitsOnly } from "@kmodern/contracts";
import { formatCardNumber } from "@kmodern/contracts/format";
import { CopyButton } from "@/components/copy-button";

function AccountValue({
  label,
  value,
  copyValue,
  copyLabel,
  description,
}: {
  label: string;
  value: string;
  copyValue: string;
  copyLabel: string;
  description?: string;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-card border border-flame-100 bg-canvas p-3 shadow-sm sm:p-4">
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <div className="text-xs font-semibold text-ash">{label}</div>
        <div className="mt-1 max-w-full break-all text-start font-mono text-base font-bold tracking-wider text-ink" dir="ltr">
          {value}
        </div>
        {description && <div className="mt-1 text-xs text-ash">{description}</div>}
      </div>
      <CopyButton value={copyValue} label={copyLabel} />
    </div>
  );
}

export function TransferAccountDetails({
  cardNumber,
  iban,
  cardDescription,
  ibanDescription,
}: {
  cardNumber: string;
  iban: string;
  cardDescription?: string;
  ibanDescription?: string;
}) {
  return (
    <div className="min-w-0 space-y-3">
      <AccountValue
        label="شماره کارت:"
        value={formatCardNumber(cardNumber)}
        copyValue={digitsOnly(cardNumber) || cardNumber}
        copyLabel="کپی شماره کارت"
        description={cardDescription}
      />
      <AccountValue
        label="شماره شبا (IBAN):"
        value={iban}
        copyValue={iban}
        copyLabel="کپی شماره شبا"
        description={ibanDescription}
      />
    </div>
  );
}
