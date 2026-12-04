import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

test("installation prompts are single use and an already-installing update is detected", async () => {
    const worker = Object.assign(new EventTarget(), { state: "installing" });
    const registration = Object.assign(new EventTarget(), {
        installing: worker,
        waiting: null,
    });
    const active = {};
    const serviceWorker = Object.assign(new EventTarget(), {
        controller: active,
        register: async () => registration,
    });
    let reloads = 0;
    const window = Object.assign(new EventTarget(), {
        isSecureContext: true,
        matchMedia: () => ({ matches: false }),
        location: { reload: () => reloads++ },
    });
    const script = fs.readFileSync(
        new URL(
            "../../resources/js/Features/Notifications/pwa.js",
            import.meta.url,
        ),
        "utf8",
    );
    const { startPwa, promptInstall, pwaSnapshot, activateUpdate } =
        vm.runInNewContext(
            script
                .replace(/^import .*\n/, "")
                .replaceAll("export ", "")
                .replace("import.meta.env.PROD", "true") +
                "\n({ startPwa, promptInstall, pwaSnapshot, activateUpdate })",
            {
                window,
                navigator: { serviceWorker, onLine: true },
                router: { on() {} },
                document: new EventTarget(),
                Set,
            },
        );
    startPwa();
    await new Promise(setImmediate);
    let prompts = 0;
    const event = Object.assign(
        new Event("beforeinstallprompt", { cancelable: true }),
        {
            prompt: async () => prompts++,
            userChoice: Promise.resolve({ outcome: "dismissed" }),
        },
    );
    window.dispatchEvent(event);
    assert.equal(await promptInstall(), "dismissed");
    assert.equal(await promptInstall(), null);
    assert.equal(prompts, 1);
    window.dispatchEvent(new Event("appinstalled"));
    assert.equal(pwaSnapshot().installed, true);

    worker.state = "installed";
    worker.dispatchEvent(new Event("statechange"));
    assert.equal(pwaSnapshot().waiting, worker);
    worker.postMessage = ({ type }) => assert.equal(type, "ACTIVATE_UPDATE");
    activateUpdate();
    assert.equal(reloads, 0);
    serviceWorker.controller = worker;
    serviceWorker.dispatchEvent(new Event("controllerchange"));
    assert.equal(reloads, 1);
});
