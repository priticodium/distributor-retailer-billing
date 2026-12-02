<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Invoice;
use App\Models\Party;
use App\Models\Payment;
use App\Models\Role;
use App\Models\User;
use App\Support\InvoiceStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->user = User::factory()->withRole(Role::BUSINESS_OWNER)->create();
        $this->actingAs($this->user);
    }

    private function party(array $attrs = []): Party
    {
        return Party::create([
            'user_id' => $this->user->id,
            'business_id' => $this->user->business_id,
            'party_name' => 'Party '.uniqid(),
            'party_type' => 'customer',
            'opening_balance_type' => 'to_collect',
            ...$attrs,
        ]);
    }

    private function invoice(Party $party, float $total, string $date, ?string $due = null, string $type = 'sales'): Invoice
    {
        static $n = 0;

        return Invoice::create([
            'business_id' => $this->user->business_id, 'user_id' => $this->user->id, 'party_id' => $party->id,
            'type' => $type, 'invoice_no' => 'T'.(++$n), 'invoice_date' => $date, 'due_date' => $due,
            'subtotal' => $total, 'total' => $total,
        ]);
    }

    private function pay(Party $party, float $amount, string $type = 'in'): void
    {
        static $n = 0;

        Payment::create([
            'business_id' => $this->user->business_id, 'user_id' => $this->user->id, 'party_id' => $party->id,
            'bank_account_id' => BankAccount::cashFor($this->user->business_id)->id,
            'type' => $type, 'payment_no' => 'P'.(++$n), 'payment_date' => now(), 'amount' => $amount, 'mode' => 'upi',
        ]);
    }

    public function test_payments_settle_opening_balance_then_oldest_invoices(): void
    {
        $party = $this->party(['opening_balance' => 100]);
        $a = $this->invoice($party, 300, now()->subDays(20)->toDateString());
        $b = $this->invoice($party, 500, now()->subDays(10)->toDateString(), now()->subDay()->toDateString());
        $c = $this->invoice($party, 200, now()->toDateString(), now()->addDays(7)->toDateString());
        $this->pay($party, 600); // 100 opening + 300 for A + 200 towards B

        $status = InvoiceStatus::for($this->user->business_id, 'sales')->keyBy('id');

        $this->assertSame(InvoiceStatus::PAID, $status[$a->id]['status']);
        $this->assertSame(InvoiceStatus::OVERDUE, $status[$b->id]['status']);
        $this->assertEquals(300, $status[$b->id]['due']);
        $this->assertSame(InvoiceStatus::UNPAID, $status[$c->id]['status']);

        $this->pay($party, 350);
        $status = InvoiceStatus::for($this->user->business_id, 'sales')->keyBy('id');
        $this->assertSame(InvoiceStatus::PAID, $status[$b->id]['status']);
        $this->assertSame(InvoiceStatus::PARTIAL, $status[$c->id]['status']);
        $this->assertEquals(150, $status[$c->id]['due']);
    }

    public function test_dashboard_shows_cards_breakdowns_and_attention_list(): void
    {
        $customer = $this->party();
        $this->invoice($customer, 1000, now()->toDateString());
        $late = $this->invoice($customer, 400, now()->toDateString(), now()->subDays(3)->toDateString());
        $this->party(); // a customer with nothing owing

        $supplier = $this->party(['party_type' => 'supplier']);
        $this->invoice($supplier, 700, now()->toDateString(), null, 'purchase');
        $this->pay($supplier, 700, 'out');

        $this->pay($customer, 1000);

        $this->get('/dashboard')->assertInertia(fn (Assert $p) => $p
            ->component('Dashboard')
            ->where('cards.awaiting_payment.count', 1)
            ->where('cards.awaiting_payment.total', 2)
            ->where('cards.awaiting_payment.amount', 400)
            ->where('cards.bills_to_pay.count', 0)
            ->where('cards.collected_this_month.collected', 1000)
            ->where('cards.collected_this_month.billed', 1400)
            ->where('cards.customers_with_dues.count', 1)
            ->where('cards.customers_with_dues.total', 2)
            ->where('salesStatus.3.key', 'paid')
            ->where('salesStatus.3.count', 1)
            ->where('salesStatus.2.key', 'overdue')
            ->where('salesStatus.2.count', 1)
            ->where('purchaseStatus.3.count', 1)
            ->where('paymentModes.1.key', 'upi')
            ->where('paymentModes.1.count', 1)
            ->has('attention', 1)
            ->where('attention.0.id', $late->id)
            ->where('attention.0.status', 'overdue')
            ->where('attention.0.days', 3)
        );
    }

    public function test_dashboard_only_counts_own_business(): void
    {
        $other = User::factory()->withRole(Role::BUSINESS_OWNER)->create();
        $party = Party::create(['user_id' => $other->id, 'business_id' => $other->business_id, 'party_name' => 'X', 'party_type' => 'customer', 'opening_balance_type' => 'to_collect']);
        Invoice::create(['business_id' => $other->business_id, 'user_id' => $other->id, 'party_id' => $party->id, 'type' => 'sales', 'invoice_no' => 'O1', 'invoice_date' => now(), 'total' => 50]);

        $this->get('/dashboard')->assertInertia(fn (Assert $p) => $p
            ->where('cards.awaiting_payment.total', 0)
            ->where('attention', []));
    }
}
