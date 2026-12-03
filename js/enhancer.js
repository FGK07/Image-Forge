/* ==========================================================
    ImageForge
    enhancer.js — Client-Side HDR Tone Mapping & Crisp 2x Upscale
========================================================== */

class ImageEnhancer {

    constructor() {

        this.maxDimension = 4096;

    }

    getTargetSize(width, height, scale) {

        let targetW = Math.round(width * scale);

        let targetH = Math.round(height * scale);

        const maxSide = Math.max(targetW, targetH);

        if (maxSide > this.maxDimension) {

            const ratio = this.maxDimension / maxSide;

            targetW = Math.round(targetW * ratio);

            targetH = Math.round(targetH * ratio);

        }

        return { width: targetW, height: targetH };

    }

    upscaleProgressive(image, targetW, targetH) {

        const srcW = image.naturalWidth || image.width;

        const srcH = image.naturalHeight || image.height;

        const midW = Math.round((srcW + targetW) / 2);

        const midH = Math.round((srcH + targetH) / 2);

        const stepCanvas = document.createElement("canvas");

        stepCanvas.width = midW;

        stepCanvas.height = midH;

        const stepCtx = stepCanvas.getContext("2d");

        stepCtx.imageSmoothingEnabled = true;

        stepCtx.imageSmoothingQuality = "high";

        stepCtx.drawImage(image, 0, 0, midW, midH);

        const outCanvas = document.createElement("canvas");

        outCanvas.width = targetW;

        outCanvas.height = targetH;

        const outCtx = outCanvas.getContext("2d");

        outCtx.imageSmoothingEnabled = true;

        outCtx.imageSmoothingQuality = "high";

        outCtx.drawImage(stepCanvas, 0, 0, targetW, targetH);

        return outCanvas;

    }

    applyHdrTone(ctx, width, height) {

        const imageData = ctx.getImageData(0, 0, width, height);

        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {

            if (data[i + 3] === 0) continue;

            let r = data[i] / 255;

            let g = data[i + 1] / 255;

            let b = data[i + 2] / 255;

            // Luminance-based shadow lift & highlight roll-off
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

            const shadowLift = (1 - lum) * (1 - lum) * 0.14;

            const highlightCompress = lum * lum * 0.08;

            const delta = shadowLift - highlightCompress;

            r = Math.min(1, Math.max(0, r + delta));

            g = Math.min(1, Math.max(0, g + delta));

            b = Math.min(1, Math.max(0, b + delta));

            // Gentle S-curve contrast
            r = r < 0.5 ? 0.5 * Math.pow(2 * r, 1.12) : 1 - 0.5 * Math.pow(2 * (1 - r), 1.12);

            g = g < 0.5 ? 0.5 * Math.pow(2 * g, 1.12) : 1 - 0.5 * Math.pow(2 * (1 - g), 1.12);

            b = b < 0.5 ? 0.5 * Math.pow(2 * b, 1.12) : 1 - 0.5 * Math.pow(2 * (1 - b), 1.12);

            // Adaptive vibrance boost (protects already saturated tones)
            const maxC = Math.max(r, g, b);

            const minC = Math.min(r, g, b);

            const sat = maxC - minC;

            const avg = (r + g + b) / 3;

            const vibrance = 0.22 * (1 - sat);

            r = r + (r - avg) * vibrance;

            g = g + (g - avg) * vibrance;

            b = b + (b - avg) * vibrance;

            data[i] = Math.min(255, Math.max(0, Math.round(r * 255)));

            data[i + 1] = Math.min(255, Math.max(0, Math.round(g * 255)));

            data[i + 2] = Math.min(255, Math.max(0, Math.round(b * 255)));

        }

        ctx.putImageData(imageData, 0, 0);

    }

    applySharpen(ctx, width, height, amount) {

        if (amount <= 0) return;

        const src = ctx.getImageData(0, 0, width, height);

        const out = ctx.createImageData(width, height);

        const s = src.data;

        const d = out.data;

        for (let y = 0; y < height; y++) {

            const yUp = Math.max(0, y - 1);

            const yDown = Math.min(height - 1, y + 1);

            for (let x = 0; x < width; x++) {

                const idx = (y * width + x) * 4;

                const alpha = s[idx + 3];

                if (alpha === 0) {

                    d[idx] = 0;

                    d[idx + 1] = 0;

                    d[idx + 2] = 0;

                    d[idx + 3] = 0;

                    continue;

                }

                const xLeft = Math.max(0, x - 1);

                const xRight = Math.min(width - 1, x + 1);

                const idxUp = (yUp * width + x) * 4;

                const idxDown = (yDown * width + x) * 4;

                const idxLeft = (y * width + xLeft) * 4;

                const idxRight = (y * width + xRight) * 4;

                for (let c = 0; c < 3; c++) {

                    const center = s[idx + c];

                    const neighbors = (
                        s[idxUp + c] +
                        s[idxDown + c] +
                        s[idxLeft + c] +
                        s[idxRight + c]
                    ) * 0.25;

                    const sharpened = center + amount * (center - neighbors);

                    d[idx + c] = Math.min(255, Math.max(0, Math.round(sharpened)));

                }

                d[idx + 3] = alpha;

            }

        }

        ctx.putImageData(out, 0, 0);

    }

    process(image, mode) {

        const srcW = image.naturalWidth || image.width;

        const srcH = image.naturalHeight || image.height;

        const doUpscale = mode === "upscale2x" || mode === "hdr_upscale2x";

        const doHdr = mode === "hdr" || mode === "hdr_upscale2x";

        let canvas;

        if (doUpscale) {

            const size = this.getTargetSize(srcW, srcH, 2);

            canvas = this.upscaleProgressive(image, size.width, size.height);

        } else {

            canvas = document.createElement("canvas");

            canvas.width = srcW;

            canvas.height = srcH;

            const ctx = canvas.getContext("2d");

            ctx.imageSmoothingEnabled = true;

            ctx.imageSmoothingQuality = "high";

            ctx.drawImage(image, 0, 0, srcW, srcH);

        }

        const ctx = canvas.getContext("2d");

        if (doHdr) {

            this.applyHdrTone(ctx, canvas.width, canvas.height);

        }

        if (doUpscale || doHdr) {

            const sharpenAmount = doUpscale ? 0.42 : 0.22;

            this.applySharpen(ctx, canvas.width, canvas.height, sharpenAmount);

        }

        return canvas;

    }

}

window.imageEnhancer = new ImageEnhancer();
