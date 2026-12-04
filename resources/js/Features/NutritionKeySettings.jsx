import { useState } from "react";
import { Button, Field } from "../Components/UI";
import { coachingJson } from "./CoachingUI";

export default function NutritionKeySettings({ configured: initial }) {
    const [configured, setConfigured] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState({});

    async function save(key, form) {
        setBusy(true);
        setFeedback({});
        try {
            const result = await coachingJson(
                "/settings/nutrition-key",
                {
                    nutrition_openai_key: key,
                },
                key === null ? "DELETE" : "PUT",
            );
            setConfigured(result.configured);
            form.reset();
            setFeedback({
                success: result.configured
                    ? "API key saved."
                    : "API key removed.",
            });
        } catch (error) {
            setFeedback({ error: error.message });
        } finally {
            setBusy(false);
        }
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                save(new FormData(form).get("key").trim(), form);
            }}
        >
            <p className="field-hint">
                Label photos you choose to scan are sent to OpenAI and use your
                API project's billing. Your key is stored encrypted and can be
                replaced or removed here.
            </p>
            <p>{configured ? "OpenAI key saved" : "No OpenAI key saved"}</p>
            <Field label="OpenAI API key" error={feedback.error}>
                <input
                    name="key"
                    type="password"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={512}
                    required
                    placeholder="sk-…"
                />
            </Field>
            {feedback.success && <p role="status">{feedback.success}</p>}
            <div className="form-actions">
                {configured && (
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={(event) =>
                            save(null, event.currentTarget.form)
                        }
                    >
                        Remove key
                    </Button>
                )}
                <Button type="submit" disabled={busy}>
                    {configured ? "Replace key" : "Save API key"}
                </Button>
            </div>
        </form>
    );
}
