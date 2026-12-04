<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NutritionEntry extends Model
{
    protected $fillable = ['name', 'logged_on', 'calories', 'protein_g', 'carbs_g', 'fat_g'];

    protected $hidden = ['user_id', 'created_at', 'updated_at'];

    public static function nutrientRules(): array
    {
        return [
            'calories' => 'nullable|integer|min:0|max:100000',
            'protein_g' => 'nullable|numeric|decimal:0,2|min:0|max:10000',
            'carbs_g' => 'nullable|numeric|decimal:0,2|min:0|max:10000',
            'fat_g' => 'nullable|numeric|decimal:0,2|min:0|max:10000',
        ];
    }
}
