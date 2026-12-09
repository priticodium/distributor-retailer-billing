# Test Report: VedaSetu BizSuite (branch `feature/billing-reports-products`)

Date: 2026-12-09

## 1. What was tested

| Area | How | Result |
|---|---|---|
| Existing automated suite | `php artisan test` (94 tests, sqlite in-memory) | **94/94 pass** |
| Frontend build | `npm run build` (Vite) | Builds, no errors |
| PHP syntax | `php -l` on app/, routes/, database/, config/ | No errors |
| Code style | `vendor/bin/pint --test` | 25 files with style-only issues (unused imports, spacing). Fix with `vendor/bin/pint` |
| Page smoke crawl | Every parameterless GET route as a signed-in owner | All 47 return 200; every Inertia page component exists |
| End-to-end in browser | Sign-up → business profile → party (GSTIN lookup) → company → product → inter-state sales invoice with line discount → payment → dashboard / outstanding / stock | All numbers agree (see §3) |
| Security / tenant isolation audit | Code review + new failing tests in `tests/Feature/AuditSecurityTest.php` | 11 bugs, all reproduced by failing tests |
| Billing / accounting audit | Code review + new failing tests in `tests/Feature/AuditBillingTest.php` | 6 bugs reproduced by failing tests, +1 preview rounding bug (§2.2) |

The `Audit*Test.php` files contain **only tests that currently fail because of real bugs**. Each one should pass once its bug is fixed, so keep them as regression tests.

## 2. Bugs found

### 2.1 Security and access control (`tests/Feature/AuditSecurityTest.php`)

Isolation between businesses held up: every route, foreign key, report and export checked was scoped to the business. All the bugs below are privilege escalation *within* one business.

| # | Severity | Bug | Where | Test |
|---|---|---|---|---|
| S1 | ✅ Fixed · **High** | A user with `roles.edit` can grant their own role permissions they don't hold | `PermissionController.php:69` | `test_role_editor_cannot_grant_self_permissions_they_do_not_hold` |
| S2 | ✅ Fixed · **High** | `copy_from` lets a role creator clone Business Admin's full permission set | `RoleController.php:73, :91` | `test_role_creator_cannot_clone_a_more_powerful_role` |
| S3 | ✅ Fixed · **High** | A user with `users.create` / `users.edit` can assign Business Admin (only Owner and Super Admin are blocked) | `UserController.php:262` | `test_user_manager_cannot_assign_a_role_more_powerful_than_their_own` |
| S4 | ✅ Fixed · **High** | A user with `users.edit` can reset a Business Admin's password (account takeover) | `User.php:118` (`canManage`), `UserController::update` | `test_user_manager_cannot_take_over_a_more_privileged_account` |
| S5 | Partly fixed · Medium | `users.edit` can deactivate users through update, bypassing the `users.delete` permission | `UserController.php:272` | `test_users_edit_without_users_delete_cannot_deactivate_via_update` |
| S6 | Medium | A user can deactivate their own role, locking themselves and everyone else on it out | `RoleController.php:121` | `test_user_cannot_deactivate_their_own_role` |
| S7 | Medium | Login lockout bypassed by reformatting the mobile number (`9876543210` vs `98765 43210`) | `AuthController.php:53` | `test_login_lockout_cannot_be_bypassed_by_reformatting_the_mobile_number` |
| S8 | Low/Med | No upper bound on invoice quantity or rate; the DB decimal overflows (500 on MySQL) | `InvoiceController.php:170, :172` | `test_invoice_item_quantity_and_rate_have_upper_bounds` |
| S9 | Low | A sales invoice can be raised against a supplier-only party | `InvoiceController.php:133` | `test_sales_invoice_rejects_supplier_only_party` |
| S10 | Low | `/activity-logs?from=not-a-date` (and its export) returns a 500 | `ActivityLogController.php:87-88` | `test_activity_log_bad_date_filter_is_not_a_server_error` |
| S11 | Low | CSV exports allow formula injection (cells starting `= + - @` are written as-is) | `Concerns/BuildsReports.php:107, :110`; also activity-log export | `test_report_csv_export_escapes_formula_cells` |

Smaller items seen, no test written:
- Editing a user without sending `is_active` reactivates them, because the default is `true` (`UserController.php:272`).
- An owner can remove `roles.edit` from their own custom role and lock themselves out of role management.
- Super Admin actions are logged with no business, so the affected business never sees them.
- Invoice and payment pages crash for a Super Admin who has no business.

**S1 to S4 fixed (2026-12-09):** one rule, `User::ungrantablePermissions()` / `User::canAssignRole()`: a user may grant, copy or assign only permissions they hold themselves (Owner and Super Admin are exempt). It is applied in:
- `PermissionController::update`: new permissions are checked; existing ones the editor lacks can still be kept or removed.
- `RoleController::store`: `copy_from` copies only the permissions the creator holds, and the flash message says how many were skipped.
- `UserController::validated`: the role being assigned is checked, and the Add/Edit User form only offers roles the user may assign.
- `User::canManage`: you cannot edit or reset the password of anyone whose role has permissions you lack.

Two tests check that legitimate use still works: `test_role_editor_can_grant_and_copy_permissions_they_hold` and `test_user_manager_can_assign_and_manage_roles_within_their_own_access`.

S5 now passes only as a side effect. An editor can still deactivate, through the edit form, a user whose permissions are all within the editor's own. A real fix needs the update action to check `users.delete` before changing `is_active`.

### 2.2 Billing, stock and accounting (`tests/Feature/AuditBillingTest.php`)

| # | Severity | Bug | Where | Test |
|---|---|---|---|---|
| B1 | **Medium** | The preview total can differ from the saved total by ₹0.01. JS `Math.round(n*100)/100` and PHP `round()` disagree on half-paisa values, e.g. 1 × ₹52.25 @18%: preview tax 9.40, saved 9.41. Fix: `Math.round((n + Number.EPSILON) * 100) / 100` | `resources/js/Components/invoiceMath.ts:12` | Checked by hand (no JS tests) |
| B2 | **Medium** | Two suppliers can't use the same bill number: uniqueness is business-wide, but supplier bill numbers are only unique per supplier. The validation rule and the DB unique index both need `party_id` | `InvoiceController.php:139-146`, migration `2026_12_02_100000…:95` | `test_two_suppliers_can_use_the_same_bill_number` |
| B3 | **Medium** | Bill-wise profit takes off only the pre-tax share of the bill discount, so it overstates profit and disagrees with P&L (sale 84.75 vs 82) | `AccountsReportController.php:168-170` | `test_bill_wise_profit_deducts_the_whole_bill_discount_like_profit_and_loss` |
| B4 | Med/Low | CGST/SGST in GSTR-1 and the GST summary drift by a paisa from the invoices: the invoice splits total tax once, the reports split per line | `GstReportController.php:246-267`, `ReportController.php:122-134` vs `InvoiceCalculator.php:46-47` | `test_gstr1_cgst_and_sgst_match_the_invoices` |
| B5 | Low/Med | A customer's advance (opening balance "to pay") never settles their invoices. The dashboard nets it, but the register and outstanding report show the invoice unpaid | `Support/InvoiceStatus.php:42-48` | `test_customer_advance_in_opening_balance_settles_their_invoice` |
| B6 | Low | Selling exactly the fractional stock split across lines is rejected (0.1 + 0.2 > 0.3 float error) | `InvoiceController.php:333, :348` | `test_selling_exactly_the_fractional_stock_split_across_lines_is_allowed` |
| B7 | Low | Rate and qty precision aren't limited, so a line saves as "1000 × 0.00 = 4.00" | `InvoiceController.php:170, :172` | `test_line_amount_matches_stored_rate_times_quantity` |

Design questions to decide (not filed as bugs):
- **Bill discount vs GST:** the bill-level discount comes off *after* tax, so GST is charged on the pre-discount value. Under CGST Act s.15(3), a discount shown on the invoice should reduce the taxable value, so tax is overstated. The code does this on purpose; please confirm the intent.
- **Product edit overwrites stock:** saving the product form writes back the stock figure loaded when the form opened. A sale made in between is lost, and the edit bypasses stock history.
- **Number lookup on sqlite:** `DocumentNumber.php:29` escapes `_` and `%` without an `ESCAPE` clause. That is fine on MySQL; on sqlite a prefix containing `_` could reuse numbers.

Not applicable: there is no invoice edit, cancel or delete, no payment delete, no credit notes and no round-off, so those flows were not tested. A billing app normally needs cancel and credit notes.

Verified OK: calculator maths (exclusive and inclusive, line and percent discounts, a discount larger than the bill is capped), amount in words (lakh/crore/paise), numbering across the 31 Mar → 1 Apr boundary and back-dating, report end dates included, overpayment carried forward, stock checks for the same product on two lines, and the balance sheet balances.

### 2.3 Found by hand in the browser

| # | Severity | Issue |
|---|---|---|
| U1 | Low | On Create Party, **Get Details** (GSTIN lookup) overwrites a party name the user already typed. It should only fill empty fields. With a test API key it fills sample data from another GSTIN; a warning is shown, but the name is still replaced. |
| U2 | Low | After a party saves, the page stays on Create Party with the form still filled and only a toast appears. Clicking Save again creates a duplicate party. Redirect to the list, or clear the form. |
| U3 | Low | At ~800 px width the invoice items table scrolls sideways and the GST and Amount columns are off-screen. The layout is fine at phone width (375 px), where it stacks. |

## 3. End-to-end check (UI, local dev DB)

Test business "QA Test Traders" (Maharashtra, GSTIN 27…), customer "QA Gujarat Retail" (Gujarat, opening balance ₹1,000 to collect), product P0001 @ ₹33.33, 18% GST, opening stock 10.

| Step | Expected | Observed |
|---|---|---|
| Choose the Gujarat party | Place of supply switches to Gujarat, IGST | ✅ |
| Product code lookup | Name, HSN, rate and GST filled in | ✅ |
| 3 × 33.33, 10% line discount | 99.99 − 10.00 = 89.99 taxable; IGST 16.20; total 106.19 | ✅ preview, ✅ saved invoice, ✅ printed invoice |
| Amount in words | "One Hundred Six Rupees and Nineteen Paise Only" | ✅ |
| Invoice number | `SL/26-27/1` | ✅ |
| Payment ₹500 | Settles opening balance first; party balance 606.19 | ✅ parties list, dashboard, outstanding report (opening 500 + current 106.19) |
| Stock | 10 − 3 = 7, value 7 × 20 = 140 | ✅ products list, stock report |

**Cleanup:** this test data is in the local MySQL DB `vedasetu_bizsuite` under the account `qa-test@example.test` (business "QA Test Traders"). Delete it when you no longer need it.

## 4. Not covered
- No TypeScript type-check: the project has no `tsconfig.json` or `typescript` package, so type errors in `.tsx` only show up at runtime.
- No JS unit tests. `resources/js/Components/invoiceMath.ts` is compared with the server only by hand (§2.2).
- Concurrency (two users saving invoices at once) and MySQL-specific behaviour: the suite runs on sqlite.
- Print/PDF layout, email delivery and the live GSTIN API (only the sample key was used).
