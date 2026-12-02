<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\GstinLookup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GstinLookupTest extends TestCase
{
    use RefreshDatabase;

    private string $gstin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->actingAs(User::factory()->withRole()->create());
        $this->gstin = self::validGstin('27AAPFU0939F1Z');
    }

    /** Append the correct check digit to the first 14 characters. */
    private static function validGstin(string $first14): string
    {
        foreach (str_split('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') as $c) {
            if (GstinLookup::checksumOk($first14 . $c)) {
                return $first14 . $c;
            }
        }

        throw new \RuntimeException('No check digit found');
    }

    public function test_rejects_a_mistyped_gstin(): void
    {
        $wrong = substr($this->gstin, 0, 14) . ($this->gstin[14] === 'A' ? 'B' : 'A');

        $this->getJson("/parties/gstin/$wrong")->assertStatus(422)->assertJson(['ok' => false]);
        $this->getJson('/parties/gstin/ABC')->assertStatus(422);
    }

    public function test_fills_state_and_pan_without_a_lookup_key(): void
    {
        config(['services.gstin.key' => null]);
        Http::fake();

        $this->getJson("/parties/gstin/{$this->gstin}")
            ->assertOk()
            ->assertJsonPath('details.pan', 'AAPFU0939F')
            ->assertJsonPath('details.state', 'Maharashtra')
            ->assertJsonPath('details.source', 'gstin');

        Http::assertNothingSent();
    }

    public function test_fetches_name_and_address_from_the_provider(): void
    {
        config(['services.gstin.key' => 'test-key', 'services.gstin.url' => 'https://gst.example.test/verify']);
        Http::fake([
            'gst.example.test/*' => Http::response(['taxpayerInfo' => [
                'gstin' => $this->gstin,
                'lgnm' => 'Sharma Traders Private Limited',
                'tradeNam' => 'Sharma Traders',
                'sts' => 'Active',
                'pradr' => ['addr' => [
                    'bno' => '12', 'bnm' => 'Shree Plaza', 'st' => 'MG Road', 'loc' => 'Andheri', 'dst' => 'Mumbai', 'pncd' => '400053',
                ]],
            ]]),
        ]);

        $this->getJson("/parties/gstin/{$this->gstin}")
            ->assertOk()
            ->assertJsonPath('details.trade_name', 'Sharma Traders')
            ->assertJsonPath('details.address', '12, Shree Plaza, MG Road, Andheri, Mumbai')
            ->assertJsonPath('details.pincode', '400053')
            ->assertJsonPath('details.status', 'Active')
            ->assertJsonPath('details.source', 'gst');
    }

    public function test_flags_sample_data_from_a_test_key(): void
    {
        config(['services.gstin.key' => 'test-key', 'services.gstin.url' => 'https://gst.example.test/verify']);
        Http::fake([
            'gst.example.test/*' => Http::response(['taxpayerInfo' => [
                'gstin' => '03DOXPM4071K1ZE',
                'lgnm' => 'Sample Person',
                'tradeNam' => 'Sample Co',
                'sts' => 'Active',
                'pradr' => ['addr' => ['loc' => 'Ludhiana', 'stcd' => 'Punjab', 'pncd' => '141008']],
            ]]),
        ]);

        $this->getJson("/parties/gstin/{$this->gstin}")
            ->assertOk()
            ->assertJsonPath('details.sample', true)
            ->assertJsonPath('details.gstin', $this->gstin)
            ->assertJsonPath('details.pan', 'AAPFU0939F');
    }

    public function test_reports_when_the_provider_finds_nothing(): void
    {
        config(['services.gstin.key' => 'test-key', 'services.gstin.url' => 'https://gst.example.test/verify']);
        Http::fake(['gst.example.test/*' => Http::response(['error' => true, 'message' => 'Invalid GSTIN'])]);

        $this->getJson("/parties/gstin/{$this->gstin}")->assertStatus(422)->assertJson(['ok' => false, 'message' => 'Invalid GSTIN']);
    }

    public function test_needs_party_create_permission(): void
    {
        $this->actingAs(User::factory()->withRole('accountant')->create());

        $this->getJson("/parties/gstin/{$this->gstin}")->assertForbidden();
    }
}
