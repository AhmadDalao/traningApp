<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('nutrition_openai_key')->nullable();
        });
        Schema::create('nutrition_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // A null date identifies a reusable meal. Logged entries are independent copies.
            $table->date('logged_on')->nullable();
            $table->string('name', 120);
            $table->unsignedInteger('calories');
            $table->decimal('protein_g', 7, 2)->nullable();
            $table->decimal('carbs_g', 7, 2)->nullable();
            $table->decimal('fat_g', 7, 2)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'logged_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nutrition_entries');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('nutrition_openai_key'));
    }
};
