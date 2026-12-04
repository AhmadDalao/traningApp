import { useState, useSyncExternalStore } from "react";
import { Download, CheckCircle2, Dumbbell, Check } from "lucide-react";
import { Button } from "../../Components/UI";
import { promptInstall, pwaSnapshot, subscribePwa } from "./pwa";

export default function InstallCard({ compact = false }) {
    const { installPrompt, installed, online } = useSyncExternalStore(
        subscribePwa,
        pwaSnapshot,
    );
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const ios =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return (
        <section
            className={`panel notification-panel ${compact ? "compact-install" : ""}`}
        >
            {compact && (
                <div className="app-phone" aria-hidden="true">
                    <div>
                        <Dumbbell size={26} />
                    </div>
                    <strong>
                        Training
                        <br />
                        Planner
                    </strong>
                </div>
            )}
            <div className="install-card-copy">
                <div className="notification-title">
                    {installed ? (
                        <CheckCircle2 size={22} />
                    ) : (
                        <Download size={22} />
                    )}
                    <h2>
                        {installed
                            ? "Training Planner is installed"
                            : compact
                              ? "Training Planner app"
                              : "Install Training Planner"}
                    </h2>
                </div>
                <p>
                    Keep your training a tap away on your home screen. An
                    internet connection is required to view and save your
                    training.
                </p>
                {compact && (
                    <ul className="install-benefits">
                        <li>
                            <Check size={16} />
                            View and manage your training
                        </li>
                        <li>
                            <Check size={16} />
                            Reminders when enabled
                        </li>
                        <li>
                            <Check size={16} />
                            Quick access from your home screen
                        </li>
                    </ul>
                )}
                {!installed &&
                    (installPrompt ? (
                        <Button
                            disabled={busy || !online}
                            onClick={async () => {
                                setBusy(true);
                                try {
                                    const outcome = await promptInstall();
                                    setMessage(
                                        outcome === "accepted"
                                            ? "Follow your browser’s installation instructions."
                                            : "You can install later from your browser’s menu.",
                                    );
                                } catch {
                                    setMessage(
                                        "Use your browser’s menu to install Training Planner.",
                                    );
                                } finally {
                                    setBusy(false);
                                }
                            }}
                        >
                            <Download size={17} />
                            {compact
                                ? "Install Training Planner"
                                : "Install app"}
                        </Button>
                    ) : (
                        <p className="notification-help">
                            {ios
                                ? "In Safari, tap Share → Add to Home Screen. If Open as Web App appears, leave it on, then tap Add."
                                : "Open your browser menu and choose Install app or Add to Home Screen. On Safari for Mac, choose File → Add to Dock."}
                        </p>
                    ))}
                {message && <p role="status">{message}</p>}
            </div>
        </section>
    );
}
