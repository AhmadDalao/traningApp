import { useState, useSyncExternalStore } from "react";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { Camera, Plus, Utensils } from "lucide-react";
import {
    Button,
    DateLabel,
    Field,
    Modal,
    PageHeader,
} from "../../Components/UI";
import { coachingJson } from "../../Features/CoachingUI";
import { pwaSnapshot, subscribePwa } from "../../Features/Notifications/pwa";

const macros = [
    ["protein_g", "Protein"],
    ["carbs_g", "Carbs"],
    ["fat_g", "Fat"],
];
const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function FoodForm({ entry, preset, meal, date, meals, scanConfigured, close }) {
    const initial = entry ?? preset;
    const form = useForm({
        name: initial?.name ?? "",
        logged_on: meal ? null : (entry?.logged_on ?? date),
        calories: initial?.calories ?? "",
        protein_g: initial?.protein_g ?? "",
        carbs_g: initial?.carbs_g ?? "",
        fat_g: initial?.fat_g ?? "",
    });
    const [selected, setSelected] = useState(preset ? String(preset.id) : "");
    const [photo, setPhoto] = useState(null);
    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState("");
    const [serving, setServing] = useState(null);
    const { today } = usePage().props;
    const { online } = useSyncExternalStore(subscribePwa, pwaSnapshot);

    async function scan() {
        setScanning(true);
        setScanError("");
        setServing(null);
        const body = new FormData();
        body.append("photo", photo);
        try {
            const data = await coachingJson("/nutrition/scan", body);
            form.setData((current) => ({
                ...current,
                calories: data.calories ?? "",
                ...Object.fromEntries(
                    macros.map(([key]) => [key, data[key] ?? ""]),
                ),
            }));
            setServing(data.serving);
            setSelected("");
        } catch (error) {
            setScanError(error.message);
        } finally {
            setScanning(false);
        }
    }

    function chooseMeal(id) {
        setSelected(id);
        const ready = meals.find((item) => String(item.id) === id);
        if (!ready) return;
        form.setData({
            ...form.data,
            name: ready.name,
            calories: ready.calories,
            ...Object.fromEntries(
                macros.map(([key]) => [key, ready[key] ?? ""]),
            ),
        });
        setServing(null);
    }

    return (
        <Modal
            title={
                entry
                    ? meal
                        ? "Edit meal"
                        : "Edit food"
                    : meal
                      ? "Create meal"
                      : "Add food"
            }
            onClose={close}
        >
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    if (online && !scanning)
                        form.submit(
                            entry ? "put" : "post",
                            `/nutrition${entry ? `/${entry.id}` : ""}?date=${date}`,
                            {
                                preserveScroll: true,
                                onSuccess: close,
                            },
                        );
                }}
            >
                <fieldset
                    className="nutrition-fields"
                    disabled={scanning || form.processing}
                >
                    {!entry && !meal && meals.length > 0 && (
                        <Field label="Use a saved meal">
                            <select
                                value={selected}
                                onChange={(event) =>
                                    chooseMeal(event.target.value)
                                }
                            >
                                <option value="">Enter food manually</option>
                                {meals.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    )}
                    <details className="nutrition-scan">
                        <summary>
                            <Camera size={17} /> Scan nutrition label
                        </summary>
                        {scanConfigured ? (
                            <>
                                <Field
                                    label="Nutrition label photo"
                                    hint="Include the serving size and all values. JPEG, PNG or WebP, up to 5 MB."
                                >
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        capture="environment"
                                        onChange={(event) =>
                                            setPhoto(
                                                event.target.files[0] ?? null,
                                            )
                                        }
                                    />
                                </Field>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={!online || !photo || scanning}
                                    onClick={scan}
                                >
                                    {scanning
                                        ? "Reading label…"
                                        : "Read label with OpenAI"}
                                </Button>
                            </>
                        ) : (
                            <p>
                                Add your OpenAI API key in{" "}
                                <Link href="/profile?section=nutrition">
                                    Settings
                                </Link>{" "}
                                to scan labels.
                            </p>
                        )}
                    </details>
                    {scanError && (
                        <p role="alert" className="field-error">
                            {scanError}
                        </p>
                    )}
                    {serving && (
                        <p role="status" className="help-box">
                            Label basis: {serving}. Check the values below and
                            adjust for the amount you ate.
                        </p>
                    )}
                    <Field
                        label={meal ? "Meal name" : "Food or meal name"}
                        error={form.errors.name}
                        required
                    >
                        <input
                            value={form.data.name}
                            maxLength={120}
                            required
                            onChange={(event) =>
                                form.setData("name", event.target.value)
                            }
                        />
                    </Field>
                    <div className="form-grid">
                        <Field
                            label="Calories (kcal)"
                            error={form.errors.calories}
                            required
                        >
                            <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={100000}
                                step={1}
                                required
                                value={form.data.calories}
                                onChange={(event) =>
                                    form.setData("calories", event.target.value)
                                }
                            />
                        </Field>
                        {!meal && (
                            <Field
                                label="Date"
                                error={form.errors.logged_on}
                                required
                            >
                                <input
                                    type="date"
                                    required
                                    max={today}
                                    value={form.data.logged_on}
                                    onChange={(event) =>
                                        form.setData(
                                            "logged_on",
                                            event.target.value,
                                        )
                                    }
                                />
                            </Field>
                        )}
                    </div>
                    <p className="field-hint">
                        Macros are optional. Enter totals for the portion you’re
                        saving.
                    </p>
                    <div className="nutrition-macros">
                        {macros.map(([key, label]) => (
                            <Field
                                key={key}
                                label={`${label} (g)`}
                                error={form.errors[key]}
                            >
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    max={10000}
                                    step="0.01"
                                    value={form.data[key]}
                                    onChange={(event) =>
                                        form.setData(key, event.target.value)
                                    }
                                />
                            </Field>
                        ))}
                    </div>
                </fieldset>
                {!online && (
                    <p className="field-hint" role="status">
                        You’re offline. Keep this form open and reconnect to
                        save or scan a label.
                    </p>
                )}
                <div className="form-actions">
                    <Button type="button" variant="secondary" onClick={close}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={!online || scanning || form.processing}
                    >
                        {meal ? "Save meal" : "Save food"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default function Nutrition({ date, entries, meals, scanConfigured }) {
    const { props, url } = usePage();
    const [editor, setEditor] = useState(() =>
        new URLSearchParams(url.split("?")[1]).has("add") ? {} : null,
    );
    const [removing, setRemoving] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");
    const totals = [["calories", "Calories"], ...macros];

    function rows(items, meal) {
        return items.map((item) => (
            <li className="nutrition-row" key={item.id}>
                <div>
                    <strong>{item.name}</strong>
                    <p>
                        {amount.format(item.calories)} kcal
                        {macros.map(([key, label]) =>
                            item[key] == null
                                ? null
                                : ` · ${amount.format(item[key])} g ${label.toLowerCase()}`,
                        )}
                    </p>
                </div>
                <div className="nutrition-actions">
                    {meal && (
                        <Button
                            type="button"
                            onClick={() => setEditor({ preset: item })}
                        >
                            Log meal
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setEditor({ entry: item, meal })}
                        aria-label={`Edit ${item.name}`}
                    >
                        Edit
                    </Button>
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                            setDeleteError("");
                            setRemoving(item);
                        }}
                        aria-label={`Delete ${item.name}`}
                    >
                        Delete
                    </Button>
                </div>
            </li>
        ));
    }

    return (
        <>
            <Head title="Nutrition" />
            <PageHeader
                title="Nutrition"
                description="Track your daily calories and macros."
            >
                <Button type="button" onClick={() => setEditor({})}>
                    <Plus size={17} /> Add food
                </Button>
            </PageHeader>
            <section
                className="panel nutrition-panel"
                aria-labelledby="food-diary"
            >
                <div className="panel-heading">
                    <div>
                        <h2 id="food-diary">Food diary</h2>
                        <DateLabel date={date} long />
                    </div>
                    <Field label="Diary date">
                        <input
                            type="date"
                            value={date}
                            max={props.today}
                            onChange={(event) => {
                                if (
                                    event.target.value &&
                                    event.target.validity.valid
                                ) {
                                    router.get(
                                        "/nutrition",
                                        { date: event.target.value },
                                        { preserveScroll: true },
                                    );
                                }
                            }}
                        />
                    </Field>
                </div>
                <dl className="nutrition-totals" aria-label="Daily totals">
                    {totals.map(([key, label]) => {
                        const known = entries.filter(
                            (item) => item[key] != null,
                        );
                        const total = known.reduce(
                            (sum, item) => sum + Number(item[key]),
                            0,
                        );
                        return (
                            <div key={key}>
                                <dt>{label}</dt>
                                <dd>
                                    {key !== "calories" && !known.length
                                        ? "—"
                                        : `${amount.format(total)} ${key === "calories" ? "kcal" : "g"}`}
                                </dd>
                                {known.length > 0 &&
                                    known.length < entries.length && (
                                        <small>
                                            {known.length} of {entries.length}{" "}
                                            entries
                                        </small>
                                    )}
                            </div>
                        );
                    })}
                </dl>
                {entries.length ? (
                    <ul className="nutrition-list">{rows(entries, false)}</ul>
                ) : (
                    <p className="field-hint">
                        Nothing logged for this day yet.
                    </p>
                )}
            </section>
            <section
                className="panel nutrition-panel"
                aria-labelledby="saved-meals"
            >
                <div className="panel-heading">
                    <div>
                        <h2 id="saved-meals">Saved meals</h2>
                        <p className="field-hint">
                            Reuse a meal and adjust the portion before logging
                            it.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setEditor({ meal: true })}
                    >
                        <Utensils size={17} /> Create meal
                    </Button>
                </div>
                {meals.length ? (
                    <ul className="nutrition-list">{rows(meals, true)}</ul>
                ) : (
                    <p className="field-hint">No saved meals yet.</p>
                )}
            </section>
            {editor && (
                <FoodForm
                    {...editor}
                    date={date}
                    meals={meals}
                    scanConfigured={scanConfigured}
                    close={() => setEditor(null)}
                />
            )}
            {removing && (
                <Modal
                    title={`Delete ${removing.name}?`}
                    onClose={() => {
                        if (!deleting) setRemoving(null);
                    }}
                >
                    <p>
                        {removing.logged_on
                            ? "This removes the food from your diary and daily totals."
                            : "This removes the saved meal. Earlier diary entries stay in your log."}
                    </p>
                    {deleteError && (
                        <p className="field-error" role="alert">
                            {deleteError}
                        </p>
                    )}
                    <div className="form-actions">
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={deleting}
                            onClick={() => setRemoving(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={deleting}
                            onClick={() => {
                                setDeleting(true);
                                router.delete(
                                    `/nutrition/${removing.id}?date=${date}`,
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => setRemoving(null),
                                        onError: () =>
                                            setDeleteError(
                                                "Could not delete this entry. Try again.",
                                            ),
                                        onFinish: () => setDeleting(false),
                                    },
                                );
                            }}
                        >
                            Delete
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}
