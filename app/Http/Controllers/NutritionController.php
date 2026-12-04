<?php

namespace App\Http\Controllers;

use App\Models\NutritionEntry;
use Illuminate\Http\Request;
use Inertia\Inertia;

class NutritionController extends Controller
{
    public function index(Request $request)
    {
        $date = $this->diaryDate($request);
        $entries = $request->user()->nutritionEntries();

        return Inertia::render('Nutrition/Index', [
            'scanConfigured' => filled($request->user()->getRawOriginal('nutrition_openai_key')),
            'date' => $date,
            'entries' => (clone $entries)->where('logged_on', $date)->latest('id')->get(),
            'meals' => $entries->whereNull('logged_on')->orderBy('name')->orderBy('id')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validateEntry($request);
        $date = $data['logged_on'] ?? $this->diaryDate($request);
        $request->user()->nutritionEntries()->create($data);

        return to_route('nutrition.index', ['date' => $date]);
    }

    public function update(Request $request, int $entry)
    {
        $record = $request->user()->nutritionEntries()->findOrFail($entry);
        $data = $this->validateEntry($request);
        abort_if(($data['logged_on'] === null) !== ($record->logged_on === null), 422);
        $date = $data['logged_on'] ?? $this->diaryDate($request);
        $record->update($data);

        return to_route('nutrition.index', ['date' => $date]);
    }

    public function destroy(Request $request, int $entry)
    {
        $record = $request->user()->nutritionEntries()->findOrFail($entry);
        $date = $request->query->has('date') ? $this->diaryDate($request) : ($record->logged_on ?? today()->toDateString());
        $record->delete();

        return to_route('nutrition.index', ['date' => $date]);
    }

    private function diaryDate(Request $request): string
    {
        return $request->validate(['date' => 'sometimes|required|date_format:Y-m-d|before_or_equal:today'])['date'] ?? today()->toDateString();
    }

    private function validateEntry(Request $request): array
    {
        return $request->validate([
            'name' => 'required|string|max:120',
            'logged_on' => 'present|nullable|date_format:Y-m-d|before_or_equal:today',
            ...NutritionEntry::nutrientRules(),
            'calories' => 'required|integer|min:0|max:100000',
        ]) + ['protein_g' => null, 'carbs_g' => null, 'fat_g' => null];
    }
}
