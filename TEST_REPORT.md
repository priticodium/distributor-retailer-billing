# Test Report: VedaSetu BizSuite (branch `feature/billing-reports-products`)

Date: 2026-12-09

**Status: all bugs found are fixed.** The full suite is **127 tests, all passing** (94 original + 33 new). The only open items are the design questions in §4.

## 1. What was tested

| Area | How | Result |
|---|---|---|
| Existing automated suite | `php artisan test` (sqlite in-memory) | 94/94 passed before the fixes; 127/127 now |
| Frontend build | `npm run build` (Vite) | Builds, no errors |
| PHP syntax | `php -l` on app/, routes/, database/, config/ | No errors |
| Code style | `vendor/bin/pint --test` | Files changed in the fix are clean. 25 older files still have style-only issues; run `vendor/bin/pint` |
| Page smoke crawl | Every parameterless GET route as a signed-in owner | All 47 return 200; every Inertia page component exists |
| End-to-end in browser | Sign-up → business profile → party (GSTIN lookup) → company → product → inter-state sales invoice with line discount → payment → dashboard / outstanding / stock | All numbers agree (see §3) |
| Security audit | Code review + tests in `tests/Feature/AuditSecurityTest.php` | 11 bugs + 4 smaller ones, all fixed |
| Billing / accounting audit | Code review + tests in `tests/Feature/AuditBillingTest.php` | 7 bugs + 3 smaller ones, all fixed |
| UI issues | Found by hand in the browser | 3 issues, all fixed and rechecked in the browser |
| New migration on MySQL | Throwaway MySQL 8.4 database: migrate → rollback → migrate, then raw inserts to check the new unique index | Works; index rules confirmed (§2.2 B2) |

Every bug in the `Audit*Test.php` files was first proven by a test that failed, and that test is now kept as a regression test. Each fix also has a test showing that legitimate use still works.

## 2. Bugs and fixes

### 2.1 Security and access control

Isolation between businesses held up: every route, foreign key, report and export checked was scoped to the business. The bugs were privilege escalation *within* one business, plus hardening gaps.

| # | Severity | Bug | Fix |
|---|---|---|---|
| S1 | **High** | A user with `roles.edit` could grant their own role permissions they don't hold | New rule `User::ungrantablePermissions()`: you can only add permissions you hold yourself (Owner/Super Admin exempt). Checked in `PermissionController::update` |
| S2 | **High** | `copy_from` cloned Business Admin's full permission set | `RoleController::store` copies only the permissions the creator holds; the flash message says how many were skipped |
| S3 | **High** | A user with `users.create`/`users.edit` could assign Business Admin | `User::canAssignRole()` is checked in `UserController::validated`; the user form offers only roles you may assign |
| S4 | **High** | A user with `users.edit` could reset a Business Admin's password (account takeover) | `User::canManage` refuses accounts whose role has permissions you lack |
| S5 | Medium | `users.edit` could deactivate users through update, bypassing `users.delete` | `UserController::update` needs `users.delete` to change `is_active` |
| S6 | Medium | A user could deactivate their own role, locking everyone on it out | `RoleController::update` refuses with a validation error |
| S7 | Medium | Login lockout bypassed by reformatting the mobile (`98765 43210`) or email case | Throttle key uses `User::throttleKey()`: lowercased email or digits-only mobile |
| S8 | Low/Med | No upper bound on quantity or rate; the DB decimal overflows (500 on MySQL) | `max` rules match the columns, plus a check that the line and invoice totals fit `decimal(15,2)` |
| S9 | Low | A sales invoice could be raised against a supplier-only party (and a purchase against a customer-only one) | `party_id` must be customer/both for sales, supplier/both for purchases |
| S10 | Low | `/activity-logs?from=not-a-date` (and its export) returned 500 | Bad dates are ignored; valid dates still filter |
| S11 | Low | CSV exports allowed formula injection (`=`, `+`, `-`, `@`, tab, CR) | New `App\Support\Csv` escapes text cells in report and activity-log exports; numbers such as `-12.50` stay numeric |

Smaller items, also fixed:
- Editing a user or role without sending `is_active` reactivated them. Now a missing value keeps the current status.
- A Super Admin with no business hit 500 errors:
  - invoice, payment and report pages now return 403 with a message;
  - the dashboard sends them to Users.

Not changed, as they're by design or need a product decision:
- An owner can remove `roles.edit` from their own custom role. Owners can always regain it, because they are exempt from the grant rule.
- Super Admin actions are logged with no business, so the affected business doesn't see them in its activity log.

### 2.2 Billing, stock and accounting

| # | Severity | Bug | Fix |
|---|---|---|---|
| B1 | **Medium** | Preview total could differ from the saved total by ₹0.01 (JS vs PHP rounding). E.g. ₹52.25 @18%: preview tax 9.40, saved 9.41 | `invoiceMath.ts` rounds like PHP (15 significant digits, then half away from zero). Compared on 576,000 cases: old code 19,749 mismatches, new code 0. Checked in the browser: preview now ₹61.66, same as saved |
| B2 | **Medium** | Two suppliers couldn't use the same bill number | Validation is scoped to the supplier. New migration `2026_12_09_100000_scope_purchase_bill_numbers_to_supplier` adds a virtual `number_scope` column (supplier for purchases, 0 for sales) and a unique index on it. On MySQL 8.4: another supplier's same number is accepted; the same supplier's or a repeated sales number is rejected |
| B3 | **Medium** | Bill-wise profit overstated profit vs P&L when there was a bill discount | The whole bill discount is deducted, as in P&L |
| B4 | Med/Low | CGST/SGST in GSTR-1 and the GST summary drifted a paisa from the invoices | `Invoice::lineCgst()` spreads each invoice's stored CGST over its lines so the report totals equal the invoices |
| B5 | Low/Med | A customer's advance (opening "to pay") never settled their invoices in the register or outstanding report | `InvoiceStatus` counts an opposite-direction opening balance as credit |
| B6 | Low | Selling exactly the fractional stock split across lines was rejected (0.1 + 0.2 > 0.3) | Quantities rounded to 3 decimals before the stock check |
| B7 | Low | A line could save as "1000 × 0.00 = 4.00" | Rate limited to 2 decimals, quantity to 3 (server rules; the quantity input step is now 0.001) |

Smaller items, also fixed:
- **Product edit overwrote stock.** Saving the form wrote back the stock it loaded with, undoing sales made meanwhile. The form now sends `stock_loaded`, and only the user's own change is applied on top of today's stock.
- **Document numbers on sqlite.** A prefix containing `_` reused numbers. The LIKE query now has an explicit `ESCAPE` clause, which works on MySQL and sqlite.

### 2.3 Found by hand in the browser

| # | Issue | Fix (rechecked in the browser) |
|---|---|---|
| U1 | GSTIN **Get Details** overwrote a party name already typed | Name and address are filled only when empty; the message says what was kept. PAN still comes from the GSTIN |
| U2 | After saving a party the filled form stayed open, so a second click made a duplicate | **Save** goes to the party list; **Save & New** returns to a blank form |
| U3 | At ~800 px the invoice items table hid the GST/Amount columns off-screen | The Amount and remove-row columns are pinned to the right while the row scrolls; columns tightened |

## 3. End-to-end check (UI, local dev DB)

Test business "QA Test Traders" (Maharashtra, GSTIN 27…), customer "QA Gujarat Retail" (Gujarat, opening balance ₹1,000 to collect), product P0001 @ ₹33.33, 18% GST, opening stock 10.

| Step | Expected | Observed |
|---|---|---|
| Choose the Gujarat party | Place of supply switches to Gujarat, IGST | ✅ |
| Product code lookup | Name, HSN, rate and GST filled in | ✅ |
| 3 × 33.33, 10% line discount | 99.99 − 10.00 = 89.99 taxable; IGST 16.20; total 106.19 | ✅ preview, ✅ saved invoice, ✅ printed invoice |
| Amount in words | "One Hundred Six Rupees and Nineteen Paise Only" | ✅ |
| Invoice number | `SL/26-27/1` | ✅ |
| Payment ₹500 | Settles opening balance first; party balance 606.19 | ✅ parties list, dashboard, outstanding report |
| Stock | 10 − 3 = 7, value 7 × 20 = 140 | ✅ products list, stock report |

**Cleanup:**
- The local MySQL DB `vedasetu_bizsuite` has this test data under `qa-test@example.test` (business "QA Test Traders", parties "QA Gujarat Retail" and "QA Supplier Two"). Delete it when no longer needed.
- The new migration has been run on that database.

## 4. Still open: design questions
- **Bill discount vs GST:** the bill-level discount comes off *after* tax, so GST is charged on the pre-discount value. Under CGST Act s.15(3), a discount shown on the invoice should reduce the taxable value. This was left as designed; please confirm the intent.
- **Missing flows:** there is no invoice edit/cancel/delete, no payment delete and no credit notes. A billing app normally needs cancel and credit notes.

## 5. Not covered
- No TypeScript type-check: the project has no `tsconfig.json` or `typescript` package.
- No JS unit test suite. `invoiceMath.ts` was compared with the PHP calculator by a one-off script (576,000 cases) that isn't in the repo.
- Concurrency (two users saving at once). The suite runs on sqlite; only the new migration was checked on MySQL.
- Print/PDF layout, email delivery and the live GSTIN API (only the sample key was used).
