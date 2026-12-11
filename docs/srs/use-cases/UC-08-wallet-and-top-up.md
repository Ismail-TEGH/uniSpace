# UC-08: Wallet and Top-Up

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-08

**Use Case Name**
UC_Wallet and Top-Up

**Actors**
Student, Safepay Sandbox

**Description**
This use case shows the student’s two balances and lets the student add Real Coin through the Safepay sandbox.

**Precondition**
Student is logged in and verified. / Wallet exists.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student opens the wallet.  →  2. System shows Campus Credits and Real Coin separately with the transaction history.
- 3. Student chooses Top Up Real Coin and enters an amount.  →  4. System creates a Safepay sandbox session and redirects the student.
- 5. Student pays in the Safepay sandbox.  →  6. Safepay calls the webhook; system verifies it and credits Real Coin once with a ledger row.
- 7. Student returns to the wallet.  →  8. System shows the updated Real Coin balance.

**Alternate Flows**
Invalid webhook signature → rejected, no money is credited. / Duplicate webhook → ignored (idempotent). / Payment cancelled or failed → no money is credited. / Campus Credits cannot be topped up and no balance can be withdrawn. / Amount is not a whole number between 10 and 500 Real Coin → the system shows an error and no Safepay session is created.

**Postconditions**
Real Coin balance increased exactly once. / A ledger entry exists for the top-up.
