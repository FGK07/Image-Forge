/* ==========================================================
    ImageForge
    bgremover.js — High-Resolution Client-Side AI Background Removal
========================================================== */

class BackgroundRemover {

    constructor() {

        this.modulePromise = null;

        this.cache = new WeakMap();

        this.cdnUrl = "https://cdn.jsdelivr.net/npm/@imgly/background-removal/+esm";

    }

    async loadLibrary(onProgress) {

        if (!this.modulePromise) {

            if (onProgress) {

                onProgress("Loading AI background removal engine...", 5);

            }

            this.modulePromise = import(this.cdnUrl).catch((error) => {

                this.modulePromise = null;

                throw error;

            });

        }

        return this.modulePromise;

    }

    async removeBackground(file, onProgress) {

        if (this.cache.has(file)) {

            if (onProgress) {

                onProgress("Using cached cutout...", 100);

            }

            return this.cache.get(file);

        }

        const lib = await this.loadLibrary(onProgress);

        const removeBgFn = lib.removeBackground || lib.default;

        if (typeof removeBgFn !== "function") {

            throw new Error("Background removal module failed to initialize.");

        }

        const config = {

            model: "isnet_fp16",

            output: {

                format: "image/png",

                quality: 1,

                type: "foreground"

            },

            progress: (key, current, total) => {

                if (!onProgress || !total) return;

                const ratio = Math.min(1, Math.max(0, current / total));

                const percent = Math.round(ratio * 100);

                if (key.includes("fetch")) {

                    onProgress(`Downloading AI model (${percent}%)...`, Math.max(10, Math.round(percent * 0.7)));

                } else {

                    onProgress(`Removing background (${percent}%)...`, 70 + Math.round(percent * 0.28));

                }

            }

        };

        const resultBlob = await removeBgFn(file, config);

        this.cache.set(file, resultBlob);

        if (onProgress) {

            onProgress("Background removed!", 100);

        }

        return resultBlob;

    }

}

window.backgroundRemover = new BackgroundRemover();
