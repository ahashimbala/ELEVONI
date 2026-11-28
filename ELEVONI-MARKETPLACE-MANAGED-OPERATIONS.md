# Elevoni managed marketplace operations

## Commercial defaults

- Supplier commission starts at 5% and is configurable in Admin → Marketplace operations.
- Commission is calculated on product subtotal only, not delivery cost.
- Quotation validity defaults to 48 hours and is configurable (1–168 hours).
- A quotation snapshots its commission rate, amount, subtotal, delivery cost, and vendor net amount. Later settings changes do not rewrite existing quotations.
- The separately quoted delivery cost is passed through to the supplier because the supplier arranges delivery; it is excluded from commission.

## Manual bank-transfer configuration

Set these server-side backend environment variables before sharing buyer quote links:

- `MARKETPLACE_BANK_NAME`
- `MARKETPLACE_ACCOUNT_NAME`
- `MARKETPLACE_ACCOUNT_NUMBER`
- `MARKETPLACE_COMMISSION_RATE=5` (fallback default before an admin settings record exists)

Set this admin frontend build variable to the deployed customer storefront origin:

- `VITE_CUSTOMER_APP_URL=https://<customer-storefront-domain>`

Do not expose the bank details as `VITE_` frontend variables. The public quotation API returns them only for an individual, high-entropy quotation reference. If the bank details are absent, the buyer page instructs the customer not to transfer.

## Operating workflow

1. A buyer submits a requirement. Approved suppliers see matching requirements without buyer names, phone numbers, email addresses, or WhatsApp details.
2. A supplier expresses interest. The interest record contains the supplier and product references, not buyer contact data.
3. Elevoni reviews supplier interest and creates a quotation in Admin → Marketplace operations. The system currently supports one selected supplier per buyer requirement.
4. Elevoni shares the customer quotation link with the buyer. The buyer accepts the quotation and transfers the full total to the configured Elevoni account.
5. The buyer submits a bank transaction reference. This is only a payment claim; it does not mark the order paid.
6. An authorized admin checks the actual bank credit and records the bank reference. Only then does the order become paid and appear in the supplier fulfilment queue.
7. The supplier arranges delivery and submits evidence through the vendor portal. Supplier evidence does not itself confirm delivery.
8. Elevoni records buyer confirmation. If the buyer does not respond, staff record follow-up reminders and then move the order to manual review. Silence never auto-confirms delivery.
9. After delivery is confirmed and no dispute is open, an admin records the supplier bank payout reference. The payout is the product subtotal less commission, plus the separately quoted delivery cost. The system records a three-business-day target from delivery confirmation (weekends excluded; public holidays are not calculated automatically).

## Important operational boundary

This is a manual transfer and manual payout ledger, not a regulated escrow service or an automatic bank integration. Staff must reconcile incoming transfers against the business bank account and initiate supplier transfers through the bank's approved channels. Confirm that Elevoni's funds-handling, consumer-protection, tax, privacy, and other legal obligations are satisfied before using this workflow with live customer funds.

The existing smoked-catfish checkout remains separate and retains its existing Paystack integration. Its delivery fee is removed and its order total is now the product subtotal only.
