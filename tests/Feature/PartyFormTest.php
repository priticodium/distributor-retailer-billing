<?php

namespace Tests\Feature;

use App\Models\Party;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PartyFormTest extends TestCase
{
    use RefreshDatabase;

    private function payload(string $name): array
    {
        return [
            'party_name' => $name,
            'opening_balance' => 0,
            'opening_balance_type' => 'to_collect',
            'party_type' => 'customer',
            'credit_period' => 30,
            'credit_limit' => 0,
        ];
    }

    /** Plain "Save" leaves the form, so a second click can't duplicate the party. */
    public function test_save_goes_to_the_party_list(): void
    {
        $this->actingAs(User::factory()->withRole()->create());

        $this->post('/parties', $this->payload('Acme'))
            ->assertRedirect('/parties')
            ->assertSessionHas('success', 'Party Acme created successfully.');

        $this->assertSame(1, Party::where('party_name', 'Acme')->count());
    }

    public function test_save_and_new_returns_to_a_fresh_form(): void
    {
        $this->actingAs(User::factory()->withRole()->create());

        $this->post('/parties?and_new=1', $this->payload('Beta'))
            ->assertRedirect('/parties/create');
    }
}
