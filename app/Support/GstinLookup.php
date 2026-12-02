<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Looks up a GSTIN.
 *
 * The state and PAN always come from the GSTIN itself. The name, address and
 * registration status come from a GST lookup provider when one is set up
 * (GSTIN_API_KEY in .env), and are cached for a day.
 */
class GstinLookup
{
    public const PATTERN = '/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/';

    private const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    /**
     * @return array{ok: bool, message?: string, details?: array<string, mixed>}
     */
    public static function find(string $gstin): array
    {
        $gstin = strtoupper(trim($gstin));

        if (! preg_match(self::PATTERN, $gstin)) {
            return ['ok' => false, 'message' => 'Enter a valid 15-character GSTIN.'];
        }

        if (! self::checksumOk($gstin)) {
            return ['ok' => false, 'message' => 'This GSTIN is not valid. Please check it for typing mistakes.'];
        }

        $stateCode = substr($gstin, 0, 2);
        $details = [
            'gstin' => $gstin,
            'pan' => substr($gstin, 2, 10),
            'state_code' => $stateCode,
            'state' => config("gst.states.$stateCode"),
            'legal_name' => null,
            'trade_name' => null,
            'address' => null,
            'pincode' => null,
            'status' => null,
            'source' => 'gstin',
        ];

        if (! config('services.gstin.key')) {
            return [
                'ok' => true,
                'details' => $details,
                'message' => 'PAN filled from the GSTIN'.($details['state'] ? " (state: {$details['state']})" : '')
                    .'. To fetch name and address, add a GST lookup key (GSTIN_API_KEY in .env).',
            ];
        }

        $remote = Cache::remember("gstin:$gstin", now()->addDay(), fn () => self::fetch($gstin));

        if ($remote === null) {
            Cache::forget("gstin:$gstin");

            return [
                'ok' => true,
                'details' => $details,
                'message' => 'Could not reach the GST lookup service, so only the PAN was filled from the GSTIN. Try again later.',
            ];
        }

        if (isset($remote['error'])) {
            Cache::forget("gstin:$gstin");

            return ['ok' => false, 'message' => $remote['error']];
        }

        // A test/demo key answers every lookup with the same sample taxpayer.
        $returned = $remote['returned_gstin'] ?? null;
        $sample = is_string($returned) && $returned !== '' && strtoupper($returned) !== $gstin;
        unset($remote['returned_gstin']);

        $result = [
            'ok' => true,
            'details' => [...$details, ...array_filter($remote, fn ($v) => $v !== null), 'source' => 'gst', 'sample' => $sample],
        ];

        if ($sample) {
            $result['message'] = "Sample data from a test GST key (it belongs to $returned, not this GSTIN). Check the name and address before saving.";
        }

        return $result;
    }

    /**
     * GSTIN check digit (the 15th character), base-36 Luhn mod N.
     */
    public static function checksumOk(string $gstin): bool
    {
        $sum = 0;
        for ($i = 0; $i < 14; $i++) {
            $value = strpos(self::CHARS, $gstin[$i]);
            $product = $value * ($i % 2 === 0 ? 1 : 2);
            $sum += intdiv($product, 36) + ($product % 36);
        }
        $check = (36 - ($sum % 36)) % 36;

        return self::CHARS[$check] === $gstin[14];
    }

    /**
     * Ask the provider. Returns null when it can't be reached, or ['error' => ...].
     *
     * @return array<string, mixed>|null
     */
    private static function fetch(string $gstin): ?array
    {
        try {
            // On Windows PHP often has no CA bundle configured; trust the Windows certificate store.
            $options = PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')
                ? ['curl' => [CURLOPT_SSL_OPTIONS => CURLSSLOPT_NATIVE_CA]]
                : [];

            $response = Http::timeout(10)->withOptions($options)->acceptJson()->get(config('services.gstin.url'), [
                'gstNo' => $gstin,
                'key_secret' => config('services.gstin.key'),
            ]);
        } catch (Throwable $e) {
            Log::warning('GSTIN lookup failed', ['gstin' => $gstin, 'error' => $e->getMessage()]);

            return null;
        }

        if (! $response->successful()) {
            Log::warning('GSTIN lookup failed', ['gstin' => $gstin, 'status' => $response->status()]);

            return null;
        }

        $info = $response->json('taxpayerInfo');

        if (! is_array($info)) {
            $message = $response->json('message');

            return ['error' => is_string($message) && $message !== '' ? $message : 'No taxpayer found for this GSTIN.'];
        }

        $addr = $info['pradr']['addr'] ?? [];
        $address = collect([
            $addr['bno'] ?? null,
            $addr['flno'] ?? null,
            $addr['bnm'] ?? null,
            $addr['st'] ?? null,
            $addr['loc'] ?? null,
            $addr['city'] ?? null,
            $addr['dst'] ?? null,
        ])->map(fn ($p) => is_string($p) ? trim($p) : null)->filter()->unique()->implode(', ');

        return [
            'returned_gstin' => $info['gstin'] ?? null,
            'legal_name' => $info['lgnm'] ?? null,
            'trade_name' => $info['tradeNam'] ?? null,
            'address' => $address !== '' ? $address : null,
            'pincode' => isset($addr['pncd']) ? (string) $addr['pncd'] : null,
            'state' => is_string($addr['stcd'] ?? null) && $addr['stcd'] !== '' ? $addr['stcd'] : null,
            'status' => $info['sts'] ?? null,
        ];
    }
}
