<?php

namespace Tests\Feature;

use App\Models\NutritionEntry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NutritionTest extends TestCase
{
    use RefreshDatabase;

    public function test_diary_and_saved_meals_are_private_independent_and_editable(): void
    {
        $owner = User::factory()->create();
        $coach = User::factory()->create(['account_type' => 'coach']);
        $coach->coachProfile()->create(['display_name' => 'Coach']);
        $today = today()->toDateString();
        $yesterday = today()->subDay()->toDateString();
        $food = ['name' => 'Rice bowl', 'calories' => 400, 'logged_on' => null, 'user_id' => $coach->id];

        $this->actingAs($owner)->post('/nutrition', $food)->assertSessionHasNoErrors()->assertRedirect('/nutrition?date='.$today);
        $meal = $owner->nutritionEntries()->firstOrFail();
        $this->assertNull($meal->protein_g);
        $this->post('/nutrition', [...$food, 'logged_on' => $yesterday, 'protein_g' => 0, 'carbs_g' => 32.5])->assertSessionHasNoErrors();
        $log = $owner->nutritionEntries()->whereNotNull('logged_on')->firstOrFail();
        $this->put('/nutrition/'.$meal->id, [...$food, 'calories' => 450])->assertSessionHasNoErrors();
        $this->assertSame(400, $log->fresh()->calories);
        $this->put('/nutrition/'.$log->id, [...$food, 'logged_on' => $yesterday, 'calories' => 425, 'protein_g' => 0, 'carbs_g' => 32.5])->assertSessionHasNoErrors();
        $this->get('/nutrition?date='.$yesterday)->assertInertia(fn (Assert $page) => $page
            ->where('entries.0.calories', 425)->where('entries.0.protein_g', fn ($value) => (float) $value === 0.0)
            ->where('meals.0.calories', 450)->has('entries', 1));
        $this->get('/nutrition')->assertInertia(fn (Assert $page) => $page->has('entries', 0));
        $this->postJson('/nutrition', [...$food, 'calories' => -1, 'fat_g' => -1, 'logged_on' => today()->addDay()->toDateString()])
            ->assertUnprocessable()->assertJsonValidationErrors(['calories', 'fat_g', 'logged_on']);
        $this->actingAs($coach)->get('/nutrition?date='.$yesterday)->assertInertia(fn (Assert $page) => $page->has('entries', 0)->has('meals', 0));
        $this->putJson('/nutrition/'.$meal->id, $food)->assertNotFound();
        $this->deleteJson('/nutrition/'.$log->id)->assertNotFound();
        $this->actingAs($owner)->delete('/nutrition/'.$meal->id)->assertRedirect();
        $this->assertDatabaseCount('nutrition_entries', 1);
    }

    public function test_key_is_encrypted_and_scan_returns_an_editable_draft_without_writing_food(): void
    {
        Http::preventStrayRequests();
        $user = User::factory()->create();
        $key = 'sk-test-'.str_repeat('x', 32);
        $photo = fn () => UploadedFile::fake()->createWithContent('label.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNbkAAAAASUVORK5CYII='));
        $this->actingAs($user)->postJson('/nutrition/scan', ['photo' => $photo()])->assertUnprocessable();
        Http::assertNothingSent();
        $this->putJson('/settings/nutrition-key', ['nutrition_openai_key' => $key])->assertExactJson(['configured' => true]);
        $this->assertNotSame($key, $user->fresh()->getRawOriginal('nutrition_openai_key'));
        $this->assertArrayNotHasKey('nutrition_openai_key', $user->fresh()->toArray());
        $this->get('/profile?section=nutrition')->assertDontSee($key)->assertInertia(fn (Assert $page) => $page->where('nutritionScanConfigured', true));
        $this->put('/settings/nutrition-key', ['nutrition_openai_key' => 'secret-nope'])->assertSessionHasErrors('nutrition_openai_key')->assertSessionMissing('_old_input.nutrition_openai_key');
        $this->postJson('/nutrition/scan', ['photo' => UploadedFile::fake()->create('label.pdf')])->assertUnprocessable();
        Http::assertNothingSent();

        $label = ['calories' => 240, 'protein_g' => 17, 'carbs_g' => 0, 'fat_g' => null, 'serving' => '1 container (150 g)'];
        Http::fake(['https://api.openai.com/v1/responses' => Http::sequence()
            ->push(['status' => 'completed', 'output' => [['type' => 'message', 'content' => [['type' => 'output_text', 'text' => json_encode($label)]]]]])
            ->push(['status' => 'incomplete', 'output' => []])
            ->push(['error' => ['message' => $key]], 401)]);
        $this->postJson('/nutrition/scan', ['photo' => $photo()])->assertOk()->assertExactJson($label);
        Http::assertSent(fn (Request $request) => $request->hasHeader('Authorization', 'Bearer '.$key)
            && $request['store'] === false && str_starts_with($request['input'][0]['content'][0]['image_url'], 'data:image/png;base64,'));
        $this->postJson('/nutrition/scan', ['photo' => $photo()])->assertUnprocessable();
        $this->postJson('/nutrition/scan', ['photo' => $photo()])->assertUnprocessable()->assertDontSee($key);
        $this->assertSame(0, NutritionEntry::count());
        $this->deleteJson('/settings/nutrition-key')->assertExactJson(['configured' => false]);
        $this->assertNull($user->fresh()->nutrition_openai_key);
    }
}
