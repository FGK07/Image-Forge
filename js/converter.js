/* ==========================================================
    ImageForge
    converter.js
========================================================== */

class ImageConverter {

    constructor() {

        this.images = [];

        this.container = document.getElementById("imageContainer");

        this.qualitySlider = document.getElementById("quality");

        this.qualityValue = document.getElementById("qualityValue");

        this.formatSelect = document.getElementById("outputFormat");

        this.removeBgToggle = document.getElementById("removeBgToggle");

        this.bgRemoveStatus = document.getElementById("bgRemoveStatus");

        this.enhanceSelect = document.getElementById("enhanceMode");

        this.activePreviewImage = null;

        this.showingOriginalInModal = false;

        this.bindEvents();

        this.initPreviewModal();

    }

    bindEvents() {

        if (this.qualitySlider) {

            this.qualityValue.textContent =
                this.qualitySlider.value + "%";

            this.qualitySlider.addEventListener("input", () => {

                this.qualityValue.textContent =
                    this.qualitySlider.value + "%";

            });

        }

        if (this.removeBgToggle) {

            this.removeBgToggle.addEventListener("change", async () => {

                if (this.removeBgToggle.checked && this.formatSelect) {

                    const fmt = this.formatSelect.value;

                    if (fmt === "jpeg" || fmt === "bmp") {

                        this.formatSelect.value = "png";

                    }

                }

                this.setBgStatus(
                    this.removeBgToggle.checked
                        ? "Active: AI high-res cutout enabled"
                        : "AI high-res cutout (PNG/WebP recommended)"
                );

                if (this.images.length) {

                    await this.reconvertAll(this.removeBgToggle.checked, null);

                }

            });

        }

        if (this.enhanceSelect) {

            this.enhanceSelect.addEventListener("change", async () => {

                if (this.images.length) {

                    await this.reconvertAll(null, this.getEnhanceMode());

                }

            });

        }

    }

    getEnhanceMode() {

        return this.enhanceSelect ? this.enhanceSelect.value : "none";

    }

    getEnhanceLabel(mode) {

        const labels = {
            hdr: "HDR",
            upscale2x: "2× Upscale",
            hdr_upscale2x: "HDR + 2×"
        };

        return labels[mode] || "";

    }

    getStatusLabel(image) {

        const parts = [];

        if (image.bgRemoved) parts.push("BG Removed");

        const enhanceLabel = this.getEnhanceLabel(image.enhanceMode);

        if (enhanceLabel) parts.push(enhanceLabel);

        return parts.length ? parts.join(" • ") : "Converted";

    }

    isRemoveBgEnabled() {

        return Boolean(this.removeBgToggle && this.removeBgToggle.checked);

    }

    setBgStatus(message) {

        if (this.bgRemoveStatus) {

            this.bgRemoveStatus.textContent = message;

        }

    }

    getQuality() {

        return Number(this.qualitySlider.value) / 100;

    }

    getOutputFormat() {

        return this.formatSelect ? this.formatSelect.value : "webp";

    }

    getOutputMimeType() {

        const format = this.getOutputFormat();

        const mimeMap = {
            webp: "image/webp",
            png: "image/png",
            jpeg: "image/jpeg",
            avif: "image/avif",
            bmp: "image/bmp",
            ico: "image/x-icon"
        };

        return mimeMap[format] || "image/webp";

    }

    getOutputExtension() {

        const format = this.getOutputFormat();

        const extMap = {
            webp: ".webp",
            png: ".png",
            jpeg: ".jpg",
            avif: ".avif",
            bmp: ".bmp",
            ico: ".ico"
        };

        return extMap[format] || ".webp";

    }

    getSourceFormatLabel(file) {

        const ext = file.name.split(".").pop().toLowerCase();

        const labelMap = {
            png: "PNG",
            jpg: "JPEG",
            jpeg: "JPEG",
            webp: "WebP",
            gif: "GIF",
            bmp: "BMP",
            tiff: "TIFF",
            tif: "TIFF",
            avif: "AVIF",
            ico: "ICO",
            svg: "SVG"
        };

        return labelMap[ext] || ext.toUpperCase();

    }

    getOutputFormatLabel() {

        const format = this.getOutputFormat();

        const labelMap = {
            webp: "WebP",
            png: "PNG",
            jpeg: "JPEG",
            avif: "AVIF",
            bmp: "BMP",
            ico: "ICO"
        };

        return labelMap[format] || format.toUpperCase();

    }

    async addImages(files) {

        for (const file of files) {

            if (!file.type.startsWith("image/")) continue;

            await this.processImage(file);

        }

    }

    async processImage(file, overrideBgRemoved = null, overrideEnhanceMode = null) {

        if (window.uiManager) {

            window.uiManager.removeEmptyState();

        }

        const removeBg = overrideBgRemoved !== null
            ? overrideBgRemoved
            : this.isRemoveBgEnabled();

        const enhanceMode = overrideEnhanceMode !== null
            ? overrideEnhanceMode
            : this.getEnhanceMode();

        let sourceForCanvas = file;

        let bgRemoved = false;

        let placeholderCard = null;

        if (removeBg && window.backgroundRemover) {

            placeholderCard = this.createProcessingCard(file.name);

            this.container.appendChild(placeholderCard);

            try {

                sourceForCanvas = await window.backgroundRemover.removeBackground(
                    file,
                    (message, percent) => {

                        this.setBgStatus(message);

                        this.updateProcessingCard(placeholderCard, message, percent);

                    }
                );

                bgRemoved = true;

                this.setBgStatus("Active: AI high-res cutout enabled");

            } catch (error) {

                console.error("Background removal failed:", error);

                this.setBgStatus("AI cutout failed — converted original image");

            }

            if (placeholderCard && placeholderCard.parentNode) {

                placeholderCard.remove();

            }

        }

        const image = await this.loadImage(sourceForCanvas);

        const result = await this.convertImage(
            image,
            file,
            bgRemoved,
            enhanceMode
        );

        this.images.push(result);

        this.renderCard(result);

        if (window.statsManager) {

            window.statsManager.update(this.images);

        }

    }

    createProcessingCard(fileName) {

        const card = document.createElement("div");

        card.className = "image-card fade-in processing-card";

        card.innerHTML = `

            <div class="image-header">

                <div class="image-name">${fileName}</div>

                <div class="image-status processing">

                    <i class="fa-solid fa-spinner fa-spin"></i>

                    <span>Removing BG...</span>

                </div>

            </div>

            <div class="progress-wrapper" style="padding-top: 20px;">

                <div class="progress-bar">

                    <div class="progress" style="width: 10%"></div>

                </div>

            </div>

        `;

        return card;

    }

    updateProcessingCard(card, message, percent) {

        if (!card) return;

        const label = card.querySelector(".image-status span");

        const bar = card.querySelector(".progress");

        if (label) label.textContent = message;

        if (bar) bar.style.width = `${percent}%`;

    }

    loadImage(file) {

        return new Promise((resolve, reject) => {

            const reader = new FileReader();

            reader.onload = e => {

                const img = new Image();

                img.onload = () => resolve(img);

                img.onerror = reject;

                img.src = e.target.result;

            };

            reader.onerror = reject;

            reader.readAsDataURL(file);

        });

    }

    async convertImage(image, file, bgRemoved = false, enhanceMode = "none") {

        let drawSource = image;

        if (enhanceMode !== "none" && window.imageEnhancer) {

            drawSource = window.imageEnhancer.process(image, enhanceMode);

        }

        const canvas = document.createElement("canvas");

        const width = drawSource.naturalWidth || drawSource.width;

        const height = drawSource.naturalHeight || drawSource.height;

        canvas.width = width;

        canvas.height = height;

        const ctx = canvas.getContext("2d");

        ctx.imageSmoothingEnabled = true;

        ctx.imageSmoothingQuality = "high";

        const format = this.getOutputFormat();

        if (bgRemoved && (format === "jpeg" || format === "bmp")) {

            ctx.fillStyle = "#ffffff";

            ctx.fillRect(0, 0, width, height);

        }

        ctx.drawImage(drawSource, 0, 0, width, height);

        const mimeType = this.getOutputMimeType();

        const quality = this.getQuality();

        const blob = await new Promise(resolve => {

            canvas.toBlob(

                resolve,

                mimeType,

                quality

            );

        });

        const ext = this.getOutputExtension();

        const outputName = file.name.replace(
            /\.(png|jpe?g|webp|gif|bmp|tiff?|avif|ico|svg)$/i,
            ext
        );

        const sourceLabel = this.getSourceFormatLabel(file);

        const outputLabel = this.getOutputFormatLabel();

        return {

            id: crypto.randomUUID(),

            name: outputName,

            originalFile: file,

            originalURL: URL.createObjectURL(file),

            originalSize: file.size,

            convertedBlob: blob,

            convertedURL: URL.createObjectURL(blob),

            convertedSize: blob.size,

            sourceLabel: sourceLabel,

            outputLabel: outputLabel,

            bgRemoved: bgRemoved,

            enhanceMode: enhanceMode,

            saving: this.calculateSaving(

                file.size,

                blob.size

            )

        };

    }

    calculateSaving(original, converted) {

        return Number(

            (

                ((original - converted) / original) * 100

            ).toFixed(1)

        );

    }

    formatSize(bytes) {

        if (bytes < 1024)

            return bytes + " B";

        if (bytes < 1024 * 1024)

            return (bytes / 1024).toFixed(1) + " KB";

        return (bytes / 1024 / 1024).toFixed(2) + " MB";

    }

    createCardElement(image) {

        const card = document.createElement("div");

        card.className = "image-card fade-in";

        card.dataset.id = image.id;

        card.innerHTML = `

            <div class="image-header">

                <div class="image-name">
                    ${image.name}
                </div>

                <div class="image-status">

                    <i class="fa-solid fa-circle-check"></i>

                    <span>${this.getStatusLabel(image)}</span>

                </div>

            </div>

            <div class="image-preview">

                <div class="preview-box">

                    <div class="preview-title">
                        ${image.sourceLabel}
                    </div>

                    <img
                        src="${image.originalURL}"
                        alt="Original Image"
                    >

                </div>

                <div class="preview-arrow">

                    <i class="fa-solid fa-arrow-right"></i>

                </div>

                <div class="preview-box">

                    <div class="preview-title">
                        ${image.outputLabel}
                    </div>

                    <img
                        src="${image.convertedURL}"
                        alt="Converted Image"
                        title="Click to preview full image"
                        class="converted-preview-img ${image.bgRemoved ? "transparent-preview" : ""}"
                    >

                </div>

            </div>

            <div class="progress-wrapper">

                <div class="progress-bar">

                    <div
                        class="progress"
                        style="width:100%"
                    ></div>

                </div>

            </div>

            <div class="image-info">

                <div class="info-box">

                    <h4>Original</h4>

                    <span>
                        ${this.formatSize(image.originalSize)}
                    </span>

                </div>

                <div class="info-box">

                    <h4>${image.outputLabel}</h4>

                    <span>
                        ${this.formatSize(image.convertedSize)}
                    </span>

                </div>

                <div class="info-box">

                    <h4>Saved</h4>

                    <span>
                        ${image.saving}%
                    </span>

                </div>

            </div>

            <div class="image-footer">

                <button
                    class="enhance-toggle-btn ${image.enhanceMode && image.enhanceMode !== "none" ? "active" : ""}"
                    data-id="${image.id}"
                    title="Cycle HDR / Upscale mode for this image"
                >

                    <i class="fa-solid fa-wand-sparkles"></i>

                    <span>${this.getEnhanceLabel(image.enhanceMode) || "HDR / 2×"}</span>

                </button>

                <button
                    class="bg-toggle-btn ${image.bgRemoved ? "active" : ""}"
                    data-id="${image.id}"
                    title="${image.bgRemoved ? "Restore Original Background" : "Remove Background"}"
                >

                    <i class="fa-solid ${image.bgRemoved ? "fa-rotate-left" : "fa-eraser"}"></i>

                    <span>${image.bgRemoved ? "Restore BG" : "Remove BG"}</span>

                </button>

                <button
                    class="download-btn"
                    data-id="${image.id}"
                >

                    <i class="fa-solid fa-download"></i>

                    Download

                </button>

                <button
                    class="delete-btn"
                    data-id="${image.id}"
                >

                    <i class="fa-solid fa-trash"></i>

                </button>

            </div>

        `;

        this.bindCardEvents(card, image);

        return card;

    }

    renderCard(image) {

        const card = this.createCardElement(image);

        this.container.appendChild(card);

    }

    bindCardEvents(card, image) {

        const enhanceToggleButton =
            card.querySelector(".enhance-toggle-btn");

        const bgToggleButton =
            card.querySelector(".bg-toggle-btn");

        const convertedPreviewImg =
            card.querySelector(".converted-preview-img");

        const downloadButton =
            card.querySelector(".download-btn");

        const deleteButton =
            card.querySelector(".delete-btn");

        if (enhanceToggleButton) {

            enhanceToggleButton.addEventListener("click", () => {

                this.toggleCardEnhance(image.id);

            });

        }

        if (convertedPreviewImg) {

            convertedPreviewImg.addEventListener("click", () => {

                this.openPreviewModal(image);

            });

        }

        if (bgToggleButton) {

            bgToggleButton.addEventListener("click", () => {

                this.toggleCardBackground(image.id);

            });

        }

        downloadButton.addEventListener("click", () => {

            this.downloadImage(image);

        });

        deleteButton.addEventListener("click", () => {

            this.removeImage(image.id);

        });

    }

    async toggleCardBackground(id) {

        const index = this.images.findIndex(img => img.id === id);

        if (index === -1) return;

        const currentImage = this.images[index];

        const targetBgRemoved = !currentImage.bgRemoved;

        if (targetBgRemoved && this.formatSelect) {

            const fmt = this.formatSelect.value;

            if (fmt === "jpeg" || fmt === "bmp") {

                this.formatSelect.value = "png";

                this.images[index].bgRemoved = true;

                await this.reconvertAll();

                return;

            }

        }

        const card = this.container.querySelector(`[data-id="${id}"]`);

        const bgBtn = card ? card.querySelector(".bg-toggle-btn") : null;

        const downloadBtn = card ? card.querySelector(".download-btn") : null;

        const statusEl = card ? card.querySelector(".image-status") : null;

        const progressBar = card ? card.querySelector(".progress") : null;

        if (bgBtn) bgBtn.disabled = true;

        if (downloadBtn) downloadBtn.disabled = true;

        if (statusEl) {

            statusEl.classList.add("processing");

            statusEl.innerHTML = `
                <i class="fa-solid fa-spinner fa-spin"></i>
                <span>${targetBgRemoved ? "Removing BG..." : "Restoring..."}</span>
            `;

        }

        if (progressBar) {

            progressBar.style.width = "15%";

        }

        let sourceForCanvas = currentImage.originalFile;

        let bgRemoved = false;

        if (targetBgRemoved && window.backgroundRemover) {

            try {

                sourceForCanvas = await window.backgroundRemover.removeBackground(
                    currentImage.originalFile,
                    (message, percent) => {

                        if (statusEl) {

                            const span = statusEl.querySelector("span");

                            if (span) span.textContent = message;

                        }

                        if (progressBar) {

                            progressBar.style.width = `${percent}%`;

                        }

                    }
                );

                bgRemoved = true;

            } catch (error) {

                console.error("Background removal failed:", error);

                this.setBgStatus("AI cutout failed for this image");

                bgRemoved = false;

            }

        }

        const loadedImg = await this.loadImage(sourceForCanvas);

        const updatedResult = await this.convertImage(
            loadedImg,
            currentImage.originalFile,
            bgRemoved,
            currentImage.enhanceMode || "none"
        );

        updatedResult.id = currentImage.id;

        this.images[index] = updatedResult;

        if (card) {

            const newCard = this.createCardElement(updatedResult);

            card.replaceWith(newCard);

        }

        if (window.statsManager) {

            window.statsManager.update(this.images);

        }

    }

    async toggleCardEnhance(id) {

        const index = this.images.findIndex(img => img.id === id);

        if (index === -1) return;

        const currentImage = this.images[index];

        const modes = ["none", "hdr", "upscale2x", "hdr_upscale2x"];

        const nextIndex = (modes.indexOf(currentImage.enhanceMode || "none") + 1) % modes.length;

        const targetEnhanceMode = modes[nextIndex];

        const card = this.container.querySelector(`[data-id="${id}"]`);

        const enhanceBtn = card ? card.querySelector(".enhance-toggle-btn") : null;

        const bgBtn = card ? card.querySelector(".bg-toggle-btn") : null;

        const downloadBtn = card ? card.querySelector(".download-btn") : null;

        const statusEl = card ? card.querySelector(".image-status") : null;

        if (enhanceBtn) enhanceBtn.disabled = true;

        if (bgBtn) bgBtn.disabled = true;

        if (downloadBtn) downloadBtn.disabled = true;

        if (statusEl) {

            statusEl.classList.add("processing");

            statusEl.innerHTML = `
                <i class="fa-solid fa-spinner fa-spin"></i>
                <span>${targetEnhanceMode === "none" ? "Restoring..." : "Enhancing..."}</span>
            `;

        }

        await new Promise(resolve => setTimeout(resolve, 20));

        let sourceForCanvas = currentImage.originalFile;

        if (currentImage.bgRemoved && window.backgroundRemover) {

            try {

                sourceForCanvas = await window.backgroundRemover.removeBackground(currentImage.originalFile);

            } catch (error) {

                console.error("Failed to reuse background cutout:", error);

            }

        }

        const loadedImg = await this.loadImage(sourceForCanvas);

        const updatedResult = await this.convertImage(
            loadedImg,
            currentImage.originalFile,
            currentImage.bgRemoved,
            targetEnhanceMode
        );

        updatedResult.id = currentImage.id;

        this.images[index] = updatedResult;

        if (card) {

            const newCard = this.createCardElement(updatedResult);

            card.replaceWith(newCard);

        }

        if (window.statsManager) {

            window.statsManager.update(this.images);

        }

    }

    /* ==========================================
        PREVIEW MODAL
    ========================================== */

    initPreviewModal() {

        const modal = document.getElementById("previewModal");

        const backdrop = document.getElementById("previewModalBackdrop");

        const closeBtn = document.getElementById("previewModalClose");

        const compareBtn = document.getElementById("previewModalCompare");

        const downloadBtn = document.getElementById("previewModalDownload");

        if (!modal) return;

        if (backdrop) {

            backdrop.addEventListener("click", () => this.closePreviewModal());

        }

        if (closeBtn) {

            closeBtn.addEventListener("click", () => this.closePreviewModal());

        }

        if (compareBtn) {

            compareBtn.addEventListener("click", () => {

                if (!this.activePreviewImage) return;

                this.showingOriginalInModal = !this.showingOriginalInModal;

                this.renderPreviewModalImage();

            });

        }

        if (downloadBtn) {

            downloadBtn.addEventListener("click", () => {

                if (this.activePreviewImage) {

                    this.downloadImage(this.activePreviewImage);

                }

            });

        }

        document.addEventListener("keydown", (e) => {

            if (e.key === "Escape" && modal.classList.contains("open")) {

                this.closePreviewModal();

            }

        });

    }

    openPreviewModal(image) {

        const modal = document.getElementById("previewModal");

        if (!modal || !image) return;

        this.activePreviewImage = image;

        this.showingOriginalInModal = false;

        this.renderPreviewModalImage();

        modal.classList.add("open");

        modal.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";

    }

    renderPreviewModalImage() {

        const image = this.activePreviewImage;

        if (!image) return;

        const titleEl = document.getElementById("previewModalTitle");

        const metaEl = document.getElementById("previewModalMeta");

        const imgEl = document.getElementById("previewModalImg");

        const compareBtn = document.getElementById("previewModalCompare");

        const showingOriginal = this.showingOriginalInModal;

        if (titleEl) {

            titleEl.textContent = image.name;

        }

        if (metaEl) {

            const extraParts = [];

            if (image.bgRemoved) extraParts.push("BG Removed");

            const enhanceLabel = this.getEnhanceLabel(image.enhanceMode);

            if (enhanceLabel) extraParts.push(enhanceLabel);

            const extraText = extraParts.length ? ` • ${extraParts.join(" • ")}` : "";

            metaEl.textContent = showingOriginal
                ? `Original (${image.sourceLabel}) • ${this.formatSize(image.originalSize)}`
                : `${image.outputLabel} • ${this.formatSize(image.convertedSize)}${extraText}`;

        }

        if (imgEl) {

            imgEl.src = showingOriginal ? image.originalURL : image.convertedURL;

            imgEl.classList.toggle("transparent-preview", !showingOriginal && Boolean(image.bgRemoved));

        }

        if (compareBtn) {

            const span = compareBtn.querySelector("span");

            if (span) {

                span.textContent = showingOriginal ? "Result" : "Original";

            }

            compareBtn.classList.toggle("active", showingOriginal);

        }

    }

    closePreviewModal() {

        const modal = document.getElementById("previewModal");

        if (!modal) return;

        modal.classList.remove("open");

        modal.setAttribute("aria-hidden", "true");

        this.activePreviewImage = null;

        document.body.style.overflow = "";

    }

        /* ==========================================
        DOWNLOAD IMAGE
    ========================================== */

    downloadImage(image) {

        const link = document.createElement("a");

        link.href = image.convertedURL;

        link.download = image.name;

        document.body.appendChild(link);

        link.click();

        document.body.removeChild(link);

    }

    /* ==========================================
        REMOVE IMAGE
    ========================================== */

    removeImage(id) {

        this.images = this.images.filter(img => img.id !== id);

        const card = this.container.querySelector(

            `[data-id="${id}"]`

        );

        if (card) {

            card.remove();

        }

        if (window.statsManager) {

            window.statsManager.update(this.images);

        }

    }

    /* ==========================================
        GET IMAGES
    ========================================== */

    getImages() {

        return this.images;

    }

    /* ==========================================
        CLEAR ALL
    ========================================== */

    clearAll() {

        this.images = [];

        this.container.innerHTML = "";

        if (window.statsManager) {

            window.statsManager.update([]);

        }

    }

    /* ==========================================
        RECONVERT ALL
    ========================================== */

    async reconvertAll(forceBgState = null, forceEnhanceMode = null) {

        if (!this.images.length) return;

        const items = this.images.map(image => ({
            file: image.originalFile,
            bgRemoved: forceBgState !== null ? forceBgState : image.bgRemoved,
            enhanceMode: forceEnhanceMode !== null ? forceEnhanceMode : (image.enhanceMode || "none")
        }));

        this.clearAll();

        for (const item of items) {

            await this.processImage(item.file, item.bgRemoved, item.enhanceMode);

        }

    }

    /* ==========================================
        TOTAL SIZE
    ========================================== */

    getTotalOriginalSize() {

        return this.images.reduce(

            (total, image) =>

                total + image.originalSize,

            0

        );

    }

    getTotalConvertedSize() {

        return this.images.reduce(

            (total, image) =>

                total + image.convertedSize,

            0

        );

    }

    getAverageSaving() {

        if (!this.images.length)

            return 0;

        const total = this.images.reduce(

            (sum, image) =>

                sum + image.saving,

            0

        );

        return Number(

            (

                total / this.images.length

            ).toFixed(1)

        );

    }

    } // ===== END CLASS =====

/* ==========================================================
    INITIALIZE
========================================================== */

window.imageConverter = new ImageConverter();

/* ==========================================================
    HANDLE FILES FROM DRAGDROP
========================================================== */

window.handleSelectedImages = async function (files) {

    await window.imageConverter.addImages(files);

};

/* ==========================================================
    QUALITY CHANGE
========================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const slider = document.getElementById("quality");

    if (!slider) return;

    let timeout;

    slider.addEventListener("input", () => {

        clearTimeout(timeout);

        timeout = setTimeout(async () => {

            if (window.imageConverter.getImages().length) {

                await window.imageConverter.reconvertAll();

            }

        }, 300);

    });

});

/* ==========================================================
    FORMAT CHANGE
========================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const formatSelect = document.getElementById("outputFormat");

    if (!formatSelect) return;

    formatSelect.addEventListener("change", async () => {

        if (window.imageConverter.getImages().length) {

            await window.imageConverter.reconvertAll();

        }

    });

});

/* ==========================================================
    CLEAR ALL BUTTON
========================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const clearButton = document.getElementById("clearAll");

    if (!clearButton) return;

    clearButton.addEventListener("click", () => {

        if (!window.imageConverter.getImages().length)

            return;

        if (confirm("Remove all images?")) {

            window.imageConverter.clearAll();

        }

    });

});

/* ==========================================================
    DOWNLOAD ALL
========================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const button = document.getElementById("downloadAll");

    if (!button) return;

    button.addEventListener("click", () => {

        if (typeof window.downloadAllImages === "function") {

            window.downloadAllImages();

        } else {

            alert("ZIP module is not loaded.");

        }

    });

});