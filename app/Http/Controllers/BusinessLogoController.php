<?php

namespace App\Http\Controllers;

use App\Models\Business;
use App\Models\BusinessLogo;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Serves a business's logo from the database. The URL carries a version
 * (?v=…) that changes with the logo, so browsers may cache it for good.
 */
class BusinessLogoController extends Controller
{
    public function __invoke(Request $request, Business $business): Response
    {
        $user = $request->user();
        abort_unless($user->isSuperAdmin() || $user->business_id === $business->id, 404);

        $logo = BusinessLogo::find($business->id);
        abort_unless($logo, 404);

        return response(base64_decode($logo->data), 200, [
            'Content-Type' => $logo->mime,
            'Cache-Control' => 'private, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
