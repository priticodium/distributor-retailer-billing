<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A business's logo image, stored base64-encoded in the database.
 */
class BusinessLogo extends Model
{
    protected $primaryKey = 'business_id';

    public $incrementing = false;

    protected $fillable = ['business_id', 'mime', 'data'];
}
