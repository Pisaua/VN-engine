(function () {
	'use strict';

	const PLUGIN_ID = 'sprite_maker';
	const STORAGE_KEY = 'sprite_maker_config_v1';
	const MAX_WEBGL_DIM = 4096;

	// =========================================================================
	// Math & General Helpers
	// =========================================================================

	function clamp(val, min, max) {
		const num = Number(val);
		if (!Number.isFinite(num)) return min;
		return Math.min(max, Math.max(min, num));
	}

	function clampInt(val, min, max) {
		return Math.round(clamp(val, min, max));
	}

	function roundTo(val, decimals = 3) {
		const f = Math.pow(10, decimals);
		return Math.round((Number(val) || 0) * f) / f;
	}

	function normalizeAngle(deg) {
		let a = ((Number(deg) || 0) + 180) % 360;
		if (a < 0) a += 360;
		a -= 180;
		return roundTo(a === -180 ? 180 : a, 2);
	}

	function deepClone(obj) {
		return JSON.parse(JSON.stringify(obj));
	}

	function sanitizeFileName(str) {
		return String(str || 'sprite')
			.replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
			.replace(/\s+/g, '_')
			.replace(/^_+|_+$/g, '') || 'sprite';
	}

	function makeId(prefix = 'preset') {
		return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
	}

	function sanitizeHexColor(hex) {
		if (typeof hex !== 'string') return '#ffffff';
		const clean = hex.trim();
		return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toLowerCase() : '#ffffff';
	}

	// =========================================================================
	// Bidirectional Camera Orbit <-> XYZ Position Math
	// Yaw = 0° places camera at -Z (North), looking at target (front of MC player)
	// =========================================================================

	function syncPositionFromOrbit(preset) {
		const target = Array.isArray(preset.target) ? preset.target : [0, 16, 0];
		const yaw = Number(preset.yaw) || 0;
		const pitch = clamp(preset.pitch, -89.9, 89.9);
		const dist = clamp(preset.distance, 0.5, 2000);

		const yawRad = (yaw * Math.PI) / 180;
		const pitchRad = (pitch * Math.PI) / 180;
		const horiz = dist * Math.cos(pitchRad);

		preset.target = [
			roundTo(target[0], 3),
			roundTo(target[1], 3),
			roundTo(target[2], 3),
		];
		preset.yaw = normalizeAngle(yaw);
		preset.pitch = roundTo(pitch, 2);
		preset.distance = roundTo(dist, 3);
		preset.position = [
			roundTo(preset.target[0] - Math.sin(yawRad) * horiz, 3),
			roundTo(preset.target[1] + Math.sin(pitchRad) * dist, 3),
			roundTo(preset.target[2] - Math.cos(yawRad) * horiz, 3),
		];
		return preset;
	}

	function syncOrbitFromPosition(preset) {
		const target = Array.isArray(preset.target) ? preset.target : [0, 16, 0];
		const pos = Array.isArray(preset.position) ? preset.position : [0, 16, -64];

		const dx = (Number(pos[0]) || 0) - (Number(target[0]) || 0);
		const dy = (Number(pos[1]) || 0) - (Number(target[1]) || 0);
		const dz = (Number(pos[2]) || 0) - (Number(target[2]) || 0);

		const dist = Math.max(0.5, Math.hypot(dx, dy, dz));
		const pitch = clamp((Math.asin(clamp(dy / dist, -1, 1)) * 180) / Math.PI, -89.9, 89.9);

		const horiz = Math.hypot(dx, dz);
		let yaw = preset.yaw || 0;
		if (horiz > 1e-4) {
			yaw = (Math.atan2(-dx, -dz) * 180) / Math.PI;
		}

		preset.target = [roundTo(target[0], 3), roundTo(target[1], 3), roundTo(target[2], 3)];
		preset.position = [roundTo(pos[0], 3), roundTo(pos[1], 3), roundTo(pos[2], 3)];
		preset.distance = roundTo(dist, 3);
		preset.pitch = roundTo(pitch, 2);
		preset.yaw = normalizeAngle(yaw);
		return preset;
	}

	// =========================================================================
	// Starter Presets & Config Store
	// =========================================================================

	const DEFAULT_PRESET_BASE = {
		id: 'custom',
		name: 'Новый пресет',
		projection: 'orthographic',
		target: [0, 16, 0],
		yaw: 35,
		pitch: 15,
		distance: 64,
		roll: 0,
		position: [0, 16, -64],
		orthoHeight: 38,
		fov: 35,
		width: 512,
		height: 512,
		lockAspect: false,
		cropEnabled: false,
		crop: { x1: 0, y1: 0, x2: 1, y2: 1 },
		cropOutputMode: 'exact',
		autoCrop: false,
		autoCropPadding: 8,
		shading: true,
		brightness: 50,
		lightSide: 0,
		lightColor: '#ffffff',
		antiAliasing: 'ssaa2',
		pixelate: 1,
	};

	function createDefaultPresets() {
		const raw = [
			{
				id: 'player_34_front',
				name: 'Игрок 3/4 Спереди',
				projection: 'orthographic',
				target: [0, 16, 0],
				yaw: 35,
				pitch: 15,
				distance: 64,
				orthoHeight: 38,
				width: 512,
				height: 512,
			},
			{
				id: 'player_front',
				name: 'Игрок Спереди',
				projection: 'orthographic',
				target: [0, 16, 0],
				yaw: 0,
				pitch: 0,
				distance: 64,
				orthoHeight: 38,
				width: 512,
				height: 512,
			},
			{
				id: 'player_side_right',
				name: 'Игрок Правый бок',
				projection: 'orthographic',
				target: [0, 16, 0],
				yaw: 90,
				pitch: 0,
				distance: 64,
				orthoHeight: 38,
				width: 512,
				height: 512,
			},
			{
				id: 'player_iso',
				name: 'Изометрия 2D (2:1)',
				projection: 'orthographic',
				target: [0, 16, 0],
				yaw: 45,
				pitch: 30,
				distance: 72,
				orthoHeight: 42,
				width: 512,
				height: 512,
			},
			{
				id: 'player_portrait',
				name: 'Портрет / Голова',
				projection: 'orthographic',
				target: [0, 27.5, 0],
				yaw: 20,
				pitch: 8,
				distance: 48,
				orthoHeight: 13,
				width: 256,
				height: 256,
			},
			{
				id: 'player_persp_3d',
				name: 'Перспектива 3D',
				projection: 'perspective',
				target: [0, 16, 0],
				yaw: 28,
				pitch: 12,
				distance: 68,
				fov: 32,
				orthoHeight: 38,
				width: 512,
				height: 512,
			},
		];
		return raw.map((item) => normalizePreset(item));
	}

	function normalizeCrop(rawCrop) {
		const c = rawCrop && typeof rawCrop === 'object' ? rawCrop : {};
		let x1 = clamp(c.x1 ?? 0, 0, 0.99);
		let y1 = clamp(c.y1 ?? 0, 0, 0.99);
		let x2 = clamp(c.x2 ?? 1, 0.01, 1);
		let y2 = clamp(c.y2 ?? 1, 0.01, 1);
		if (x2 < x1) [x1, x2] = [x2, x1];
		if (y2 < y1) [y1, y2] = [y2, y1];
		if (x2 - x1 < 0.01) {
			if (x1 + 0.01 <= 1) x2 = x1 + 0.01;
			else x1 = x2 - 0.01;
		}
		if (y2 - y1 < 0.01) {
			if (y1 + 0.01 <= 1) y2 = y1 + 0.01;
			else y1 = y2 - 0.01;
		}
		return {
			x1: roundTo(x1, 4),
			y1: roundTo(y1, 4),
			x2: roundTo(x2, 4),
			y2: roundTo(y2, 4),
		};
	}

	function normalizePreset(raw) {
		const src = raw && typeof raw === 'object' ? raw : {};
		const hasOrbit = typeof src.yaw === 'number' || typeof src.pitch === 'number' || typeof src.distance === 'number';
		const hasPosition = Array.isArray(src.position) && src.position.length === 3;

		const preset = {
			id: typeof src.id === 'string' && src.id.trim() ? src.id.trim() : makeId('preset'),
			name: typeof src.name === 'string' && src.name.trim() ? src.name.trim() : DEFAULT_PRESET_BASE.name,
			projection: src.projection === 'perspective' ? 'perspective' : 'orthographic',
			target: Array.isArray(src.target) && src.target.length === 3
				? [Number(src.target[0]) || 0, Number(src.target[1]) || 0, Number(src.target[2]) || 0]
				: deepClone(DEFAULT_PRESET_BASE.target),
			yaw: typeof src.yaw === 'number' ? src.yaw : DEFAULT_PRESET_BASE.yaw,
			pitch: typeof src.pitch === 'number' ? src.pitch : DEFAULT_PRESET_BASE.pitch,
			distance: typeof src.distance === 'number' ? src.distance : DEFAULT_PRESET_BASE.distance,
			roll: roundTo(clamp(src.roll ?? 0, -180, 180), 2),
			position: hasPosition
				? [Number(src.position[0]) || 0, Number(src.position[1]) || 0, Number(src.position[2]) || 0]
				: deepClone(DEFAULT_PRESET_BASE.position),
			orthoHeight: roundTo(clamp(src.orthoHeight ?? DEFAULT_PRESET_BASE.orthoHeight, 1, 500), 2),
			fov: roundTo(clamp(src.fov ?? DEFAULT_PRESET_BASE.fov, 5, 140), 1),
			width: clampInt(src.width ?? DEFAULT_PRESET_BASE.width, 16, MAX_WEBGL_DIM),
			height: clampInt(src.height ?? DEFAULT_PRESET_BASE.height, 16, MAX_WEBGL_DIM),
			lockAspect: Boolean(src.lockAspect),
			cropEnabled: Boolean(src.cropEnabled),
			crop: normalizeCrop(src.crop),
			cropOutputMode: ['exact', 'fit', 'zoom'].includes(src.cropOutputMode) ? src.cropOutputMode : 'exact',
			autoCrop: Boolean(src.autoCrop),
			autoCropPadding: clampInt(src.autoCropPadding ?? DEFAULT_PRESET_BASE.autoCropPadding, 0, 256),
			shading: src.shading === undefined ? true : Boolean(src.shading),
			brightness: clampInt(src.brightness ?? DEFAULT_PRESET_BASE.brightness, 0, 100),
			lightSide: clampInt(src.lightSide ?? DEFAULT_PRESET_BASE.lightSide, 0, 5),
			lightColor: sanitizeHexColor(src.lightColor),
			antiAliasing: ['off', 'msaa', 'ssaa2', 'ssaa4'].includes(src.antiAliasing) ? src.antiAliasing : 'ssaa2',
			pixelate: [1, 2, 3, 4, 8].includes(Number(src.pixelate)) ? Number(src.pixelate) : 1,
		};

		if (hasPosition && !hasOrbit) {
			syncOrbitFromPosition(preset);
		} else {
			syncPositionFromOrbit(preset);
		}
		return preset;
	}

	function normalizeConfig(raw) {
		const src = raw && typeof raw === 'object' ? raw : {};
		let presets = Array.isArray(src.presets) && src.presets.length
			? src.presets.map((p) => normalizePreset(p))
			: createDefaultPresets();

		// Ensure unique preset IDs
		const seen = new Set();
		presets.forEach((p) => {
			if (seen.has(p.id)) p.id = makeId('preset');
			seen.add(p.id);
		});

		const activePresetId = presets.some((p) => p.id === src.activePresetId)
			? src.activePresetId
			: presets[0].id;

		return {
			version: 1,
			activePresetId,
			autoSaveFolder: typeof src.autoSaveFolder === 'string' ? src.autoSaveFolder : '',
			fileNamePattern: typeof src.fileNamePattern === 'string' && src.fileNamePattern.trim()
				? src.fileNamePattern
				: '{project}_{preset}_{index}',
			quickSaveCounter: clampInt(src.quickSaveCounter ?? 1, 1, 999999),
			showViewportOverlay: Boolean(src.showViewportOverlay),
			showCameraGizmo: Boolean(src.showCameraGizmo),
			presets,
		};
	}

	const ConfigStore = {
		data: null,
		lastSavedAt: null,
		load() {
			let parsed = null;
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				if (raw) parsed = JSON.parse(raw);
			} catch (err) {
				console.warn('[SpriteMaker] Не удалось прочитать конфиг из localStorage:', err);
			}
			this.data = normalizeConfig(parsed);
			return this.data;
		},
		save() {
			if (!this.data) this.load();
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
				this.lastSavedAt = Date.now();
			} catch (err) {
				console.error('[SpriteMaker] Не удалось сохранить конфиг:', err);
			}
		},
		getActivePreset() {
			if (!this.data) this.load();
			let preset = this.data.presets.find((p) => p.id === this.data.activePresetId);
			if (!preset) {
				if (!this.data.presets.length) {
					this.data.presets = createDefaultPresets();
				}
				preset = this.data.presets[0];
				this.data.activePresetId = preset.id;
			}
			return preset;
		},
		setActivePreset(id) {
			if (!this.data) this.load();
			if (this.data.presets.some((p) => p.id === id)) {
				this.data.activePresetId = id;
				this.save();
			}
		},
		resetDefaults() {
			const defaults = createDefaultPresets();
			this.data.presets = defaults;
			this.data.activePresetId = defaults[0].id;
			this.save();
			return defaults[0];
		},
		exportJson(singlePresetOnly = false) {
			const preset = this.getActivePreset();
			const payload = singlePresetOnly ? preset : this.data;
			const name = singlePresetOnly
				? `sprite_preset_${sanitizeFileName(preset.name)}`
				: 'sprite_maker_config';
			Blockbench.export({
				resource_id: 'sprite_maker_config',
				extensions: ['json'],
				type: 'Sprite Maker Config',
				name,
				savetype: 'text',
				content: JSON.stringify(payload, null, 2),
			});
		},
		importJson(onImported) {
			Blockbench.import({
				resource_id: 'sprite_maker_config',
				extensions: ['json'],
				type: 'Sprite Maker Config',
				readtype: 'text',
			}, (files) => {
				if (!files || !files.length) return;
				try {
					const parsed = JSON.parse(files[0].content);
					if (parsed && Array.isArray(parsed.presets)) {
						// Full config import — ask or merge cleanly without losing unrelated settings if desired
						const incoming = normalizeConfig(parsed);
						const mergeOrReplace = (mode) => {
							if (mode === 'replace') {
								this.data = incoming;
							} else {
								const existingIds = new Set(this.data.presets.map((p) => p.id));
								incoming.presets.forEach((p) => {
									const clone = normalizePreset(p);
									if (existingIds.has(clone.id)) clone.id = makeId('preset');
									existingIds.add(clone.id);
									this.data.presets.push(clone);
									this.data.activePresetId = clone.id;
								});
							}
							this.save();
							Blockbench.showQuickMessage('Sprite Maker: конфиг импортирован', 2000);
							if (onImported) onImported();
						};

						if (typeof Blockbench.showMessageBox === 'function') {
							Blockbench.showMessageBox({
								title: 'Импорт конфига Sprite Maker',
								message: `Найдено пресетов: ${incoming.presets.length}. Добавить к текущим или заменить весь список?`,
								buttons: ['Добавить к текущим', 'Заменить всё', 'Отмена'],
								confirm: 0,
								cancel: 2,
							}, (btn) => {
								if (btn === 0) mergeOrReplace('merge');
								else if (btn === 1) mergeOrReplace('replace');
							});
						} else {
							mergeOrReplace('merge');
						}
					} else if (parsed && typeof parsed === 'object' && (parsed.name || parsed.target || parsed.position || parsed.yaw !== undefined)) {
						const importedPreset = normalizePreset(parsed);
						if (this.data.presets.some((p) => p.id === importedPreset.id)) {
							importedPreset.id = makeId('preset');
						}
						this.data.presets.push(importedPreset);
						this.data.activePresetId = importedPreset.id;
						this.save();
						Blockbench.showQuickMessage(`Пресет «${importedPreset.name}» импортирован`, 2000);
						if (onImported) onImported();
					} else {
						Blockbench.showQuickMessage('Ошибка: неверный формат JSON конфига Sprite Maker', 2500);
					}
				} catch (err) {
					console.error('[SpriteMaker] Ошибка импорта JSON:', err);
					Blockbench.showQuickMessage('Ошибка чтения JSON файла', 2500);
				}
			});
		},
	};

	// =========================================================================
	// Clean Offscreen Sprite Renderer
	// =========================================================================

	let cameraGizmoGroup = null;

	function getCropPixelRect(preset, w, h) {
		const c = normalizeCrop(preset.crop);
		const x1 = clampInt(c.x1 * w, 0, w - 1);
		const y1 = clampInt(c.y1 * h, 0, h - 1);
		const x2 = clampInt(c.x2 * w, x1 + 1, w);
		const y2 = clampInt(c.y2 * h, y1 + 1, h);
		return {
			x: x1,
			y: y1,
			w: Math.max(1, x2 - x1),
			h: Math.max(1, y2 - y1),
			x2,
			y2,
		};
	}

	function createCameraForPreset(preset, fullW, fullH, viewOffsetRect) {
		const pos = Array.isArray(preset.position) ? preset.position : [0, 16, -64];
		const target = Array.isArray(preset.target) ? preset.target : [0, 16, 0];
		const aspect = fullW / Math.max(1, fullH);

		let cam;
		if (preset.projection === 'perspective') {
			const fov = clamp(preset.fov, 5, 140);
			cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 20000);
		} else {
			const halfH = Math.max(0.5, Number(preset.orthoHeight) || 38) / 2;
			const halfW = halfH * aspect;
			cam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -2000, 10000);
		}

		// Layer 0 contains model meshes; grid & axis gizmo layers 1..6 are excluded
		cam.layers.set(0);
		cam.position.set(pos[0], pos[1], pos[2]);
		cam.up.set(0, 1, 0);
		cam.lookAt(target[0], target[1], target[2]);
		if (preset.roll) {
			cam.rotateZ((Number(preset.roll) * Math.PI) / 180);
		}

		if (viewOffsetRect && typeof cam.setViewOffset === 'function') {
			cam.setViewOffset(fullW, fullH, viewOffsetRect.x, viewOffsetRect.y, viewOffsetRect.w, viewOffsetRect.h);
		}

		cam.updateMatrixWorld(true);
		cam.updateProjectionMatrix();
		return cam;
	}

	function getOffscreenRenderer(antiAliasing) {
		const useAA = antiAliasing === 'msaa';
		let targetPreview = null;
		if (useAA) {
			targetPreview = (typeof MediaPreview !== 'undefined' && MediaPreview)
				|| (typeof Screencam !== 'undefined' && Screencam.NoAAPreview)
				|| Preview.selected;
		} else {
			targetPreview = (typeof Screencam !== 'undefined' && Screencam.NoAAPreview)
				|| (typeof MediaPreview !== 'undefined' && MediaPreview)
				|| Preview.selected;
		}
		return targetPreview ? targetPreview.renderer : null;
	}

	function create2DCanvas(width, height) {
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(width));
		canvas.height = Math.max(1, Math.round(height));
		const ctx = canvas.getContext('2d');
		return [canvas, ctx];
	}

	function detectContentBounds(canvas, paddingPx = 0) {
		const w = canvas.width;
		const h = canvas.height;
		const ctx = canvas.getContext('2d');
		const data = ctx.getImageData(0, 0, w, h).data;

		let minX = w;
		let minY = h;
		let maxX = -1;
		let maxY = -1;

		for (let y = 0; y < h; y++) {
			const rowOffset = y * w * 4;
			for (let x = 0; x < w; x++) {
				if (data[rowOffset + x * 4 + 3] > 0) {
					if (x < minX) minX = x;
					if (x > maxX) maxX = x;
					if (y < minY) minY = y;
					if (y > maxY) maxY = y;
				}
			}
		}

		if (maxX < minX || maxY < minY) {
			return null;
		}

		const pad = Math.max(0, Math.round(paddingPx));
		const x1 = Math.max(0, minX - pad);
		const y1 = Math.max(0, minY - pad);
		const x2 = Math.min(w, maxX + 1 + pad);
		const y2 = Math.min(h, maxY + 1 + pad);

		return {
			px: { x: x1, y: y1, w: x2 - x1, h: y2 - y1, x2, y2 },
			norm: normalizeCrop({
				x1: x1 / w,
				y1: y1 / h,
				x2: x2 / w,
				y2: y2 / h,
			}),
		};
	}

	function renderSprite(preset, opts = {}) {
		const renderer = getOffscreenRenderer(preset.antiAliasing);
		if (!renderer) {
			throw new Error('WebGL renderer Blockbench не найден');
		}

		const baseW = clampInt(preset.width, 16, MAX_WEBGL_DIM);
		const baseH = clampInt(preset.height, 16, MAX_WEBGL_DIM);
		const isPreview = Boolean(opts.previewMaxDim);
		const fullFrameForEditor = Boolean(opts.fullFrameForEditor);

		let outW = baseW;
		let outH = baseH;
		let viewOffsetRect = null;

		// Zoom crop mode renders only the framed region at crisp full resolution
		if (preset.cropEnabled && preset.cropOutputMode === 'zoom' && !fullFrameForEditor) {
			const rect = getCropPixelRect(preset, baseW, baseH);
			viewOffsetRect = rect;
			const targetMax = Math.max(baseW, baseH);
			if (rect.w >= rect.h) {
				outW = targetMax;
				outH = Math.max(1, Math.round(targetMax * (rect.h / rect.w)));
			} else {
				outH = targetMax;
				outW = Math.max(1, Math.round(targetMax * (rect.w / rect.h)));
			}
		}

		if (isPreview) {
			const maxDim = Math.max(64, Number(opts.previewMaxDim) || 520);
			const scale = Math.min(1, maxDim / Math.max(outW, outH));
			outW = Math.max(16, Math.round(outW * scale));
			outH = Math.max(16, Math.round(outH * scale));
		}

		let ssaa = 1;
		if (!isPreview) {
			if (preset.antiAliasing === 'ssaa4') ssaa = 4;
			else if (preset.antiAliasing === 'ssaa2') ssaa = 2;
		}
		while (ssaa > 1 && (outW * ssaa > MAX_WEBGL_DIM || outH * ssaa > MAX_WEBGL_DIM)) {
			ssaa = ssaa === 4 ? 2 : 1;
		}

		const renderW = outW * ssaa;
		const renderH = outH * ssaa;
		const cam = createCameraForPreset(preset, baseW, baseH, viewOffsetRect);

		// Save global scene & shading states to guarantee complete restoration
		const prevBg = Canvas.scene.background;
		const prevFog = Canvas.scene.fog;
		const prevShading = settings.shading ? settings.shading.value : true;
		const prevBrightness = settings.brightness ? settings.brightness.value : 50;
		const prevLightSide = Canvas.global_light_side;
		const prevLightColor = Canvas.global_light_color ? Canvas.global_light_color.clone() : null;

		const restoredVisibility = [];
		const hideObject = (obj) => {
			if (!obj) return;
			restoredVisibility.push([obj, obj.visible]);
			obj.visible = false;
		};

		let rawCanvas;
		try {
			Canvas.scene.background = null;
			Canvas.scene.fog = null;

			if (settings.shading) settings.shading.value = Boolean(preset.shading);
			if (settings.brightness) settings.brightness.value = clampInt(preset.brightness, 0, 100);
			Canvas.global_light_side = clampInt(preset.lightSide, 0, 5);
			if (Canvas.global_light_color) {
				Canvas.global_light_color.set(sanitizeHexColor(preset.lightColor));
			}
			if (typeof Canvas.updateShading === 'function') {
				Canvas.updateShading();
			}

			// Hide active PreviewModels (studio pedestals/floors/skyboxes)
			if (typeof PreviewModel !== 'undefined' && typeof PreviewModel.getActiveModels === 'function') {
				PreviewModel.getActiveModels().forEach((m) => hideObject(m.model_3d));
			}
			// Hide reference images
			if (typeof ReferenceImage !== 'undefined' && Array.isArray(ReferenceImage.all)) {
				ReferenceImage.all.forEach((r) => hideObject(r.scene_object));
			}
			// Hide non-renderable dev helpers (locators, null objects, cameras)
			if (typeof Outliner !== 'undefined' && Array.isArray(Outliner.elements)) {
				Outliner.elements.forEach((el) => {
					const type = el && el.type;
					if (el && el.mesh && (type === 'locator' || type === 'null_object' || type === 'camera')) {
						hideObject(el.mesh);
					}
				});
			}
			// Hide our own 3D camera gizmo
			hideObject(cameraGizmoGroup);

			const renderCore = () => {
				const prevSize = new THREE.Vector2();
				if (typeof renderer.getSize === 'function') {
					renderer.getSize(prevSize);
				} else {
					prevSize.set(renderer.domElement.width, renderer.domElement.height);
				}
				const prevPixelRatio = typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1;
				const prevClearColor = new THREE.Color();
				if (typeof renderer.getClearColor === 'function') {
					renderer.getClearColor(prevClearColor);
				}
				const prevClearAlpha = typeof renderer.getClearAlpha === 'function' ? renderer.getClearAlpha() : 0;

				try {
					if (typeof renderer.setPixelRatio === 'function') renderer.setPixelRatio(1);
					renderer.setSize(renderW, renderH, false);
					if (typeof renderer.setClearColor === 'function') renderer.setClearColor(0x000000, 0);
					if (typeof renderer.clear === 'function') renderer.clear(true, true, true);
					renderer.render(Canvas.scene, cam);

					const [c, ctx] = create2DCanvas(outW, outH);
					ctx.clearRect(0, 0, outW, outH);
					ctx.imageSmoothingEnabled = ssaa > 1;
					if (ssaa > 1) ctx.imageSmoothingQuality = 'high';
					ctx.drawImage(renderer.domElement, 0, 0, renderW, renderH, 0, 0, outW, outH);
					rawCanvas = c;
				} finally {
					if (typeof renderer.setClearColor === 'function') {
						renderer.setClearColor(prevClearColor, prevClearAlpha);
					}
					if (typeof renderer.setPixelRatio === 'function') renderer.setPixelRatio(prevPixelRatio);
					renderer.setSize(prevSize.x || 1, prevSize.y || 1, false);
				}
			};

			if (typeof Canvas.withoutGizmos === 'function') {
				Canvas.withoutGizmos(renderCore);
			} else {
				renderCore();
			}
		} finally {
			for (let i = restoredVisibility.length - 1; i >= 0; i--) {
				const [obj, wasVisible] = restoredVisibility[i];
				obj.visible = wasVisible;
			}
			Canvas.scene.background = prevBg;
			Canvas.scene.fog = prevFog;
			if (settings.shading) settings.shading.value = prevShading;
			if (settings.brightness) settings.brightness.value = prevBrightness;
			Canvas.global_light_side = prevLightSide;
			if (Canvas.global_light_color && prevLightColor) {
				Canvas.global_light_color.copy(prevLightColor);
			}
			if (typeof Canvas.updateShading === 'function') {
				Canvas.updateShading();
			}
		}

		let resultCanvas = rawCanvas;

		// Pixelate post-process
		const pix = clampInt(preset.pixelate, 1, 8);
		if (pix > 1) {
			const pw = Math.max(1, Math.round(resultCanvas.width / pix));
			const ph = Math.max(1, Math.round(resultCanvas.height / pix));
			const [small, sctx] = create2DCanvas(pw, ph);
			sctx.imageSmoothingEnabled = false;
			sctx.drawImage(resultCanvas, 0, 0, resultCanvas.width, resultCanvas.height, 0, 0, pw, ph);

			const [pixCanvas, pctx] = create2DCanvas(resultCanvas.width, resultCanvas.height);
			pctx.imageSmoothingEnabled = false;
			pctx.drawImage(small, 0, 0, pw, ph, 0, 0, pixCanvas.width, pixCanvas.height);
			resultCanvas = pixCanvas;
		}

		// Post-render frame crop (skipped in zoom mode since WebGL already rendered the sub-rect)
		if (!fullFrameForEditor && preset.cropEnabled && preset.cropOutputMode !== 'zoom') {
			const rect = getCropPixelRect(preset, resultCanvas.width, resultCanvas.height);
			if (preset.cropOutputMode === 'fit') {
				const targetW = isPreview ? outW : baseW;
				const targetH = isPreview ? outH : baseH;
				const [fitCanvas, fctx] = create2DCanvas(targetW, targetH);
				const scale = Math.min(targetW / rect.w, targetH / rect.h);
				const dw = Math.max(1, Math.round(rect.w * scale));
				const dh = Math.max(1, Math.round(rect.h * scale));
				const dx = Math.round((targetW - dw) / 2);
				const dy = Math.round((targetH - dh) / 2);
				fctx.imageSmoothingEnabled = pix === 1 && preset.antiAliasing !== 'off';
				if (fctx.imageSmoothingEnabled) fctx.imageSmoothingQuality = 'high';
				fctx.drawImage(resultCanvas, rect.x, rect.y, rect.w, rect.h, dx, dy, dw, dh);
				resultCanvas = fitCanvas;
			} else {
				const [cropCanvas, cctx] = create2DCanvas(rect.w, rect.h);
				cctx.imageSmoothingEnabled = false;
				cctx.drawImage(resultCanvas, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
				resultCanvas = cropCanvas;
			}
		}

		// Auto-crop empty transparent margins
		if (!fullFrameForEditor && preset.autoCrop) {
			const padScale = isPreview ? outW / Math.max(1, baseW) : 1;
			const bounds = detectContentBounds(resultCanvas, Math.round((preset.autoCropPadding || 0) * padScale));
			if (bounds) {
				const { x, y, w, h } = bounds.px;
				const [trimmed, tctx] = create2DCanvas(w, h);
				tctx.drawImage(resultCanvas, x, y, w, h, 0, 0, w, h);
				resultCanvas = trimmed;
			}
		}

		return {
			canvas: resultCanvas,
			width: resultCanvas.width,
			height: resultCanvas.height,
			dataUrl: resultCanvas.toDataURL('image/png'),
		};
	}

	// =========================================================================
	// Viewport Sync, Auto-Frame, Viewport Overlay & 3D Camera Gizmo
	// =========================================================================

	function syncFromViewport(preset) {
		const preview = Preview.selected;
		if (!preview || !preview.camera || !preview.controls) {
			Blockbench.showQuickMessage('Нет активного 3D-вьюпорта', 1800);
			return false;
		}
		const pos = preview.camera.position;
		const tar = preview.controls.target;
		preset.position = [roundTo(pos.x, 3), roundTo(pos.y, 3), roundTo(pos.z, 3)];
		preset.target = [roundTo(tar.x, 3), roundTo(tar.y, 3), roundTo(tar.z, 3)];
		syncOrbitFromPosition(preset);

		preset.projection = preview.isOrtho ? 'orthographic' : 'perspective';
		const fov = preview.camPers ? preview.camPers.fov : 35;
		preset.fov = roundTo(clamp(fov, 5, 140), 1);

		if (preview.isOrtho && preview.camOrtho) {
			const zoom = Math.max(0.01, preview.camOrtho.zoom || 1);
			const span = Math.abs(preview.camOrtho.top - preview.camOrtho.bottom) / zoom;
			if (Number.isFinite(span) && span > 0) {
				preset.orthoHeight = roundTo(clamp(span, 1, 500), 2);
			}
		} else {
			const estHeight = 2 * preset.distance * Math.tan(((preset.fov || 35) * Math.PI) / 360);
			if (Number.isFinite(estHeight) && estHeight > 0) {
				preset.orthoHeight = roundTo(clamp(estHeight, 1, 500), 2);
			}
		}
		return true;
	}

	function applyToViewport(preset) {
		const preview = Preview.selected;
		if (!preview || !preview.camera || !preview.controls) return false;

		if (typeof preview.setProjectionMode === 'function') {
			preview.setProjectionMode(preset.projection === 'orthographic');
		}
		if (typeof preview.setLockedAngle === 'function') {
			preview.setLockedAngle(null);
		}
		preview.camera.position.set(preset.position[0], preset.position[1], preset.position[2]);
		preview.controls.target.set(preset.target[0], preset.target[1], preset.target[2]);

		if (preset.projection === 'perspective' && preview.camPers) {
			if (typeof preview.setFOV === 'function') {
				preview.setFOV(preset.fov);
			} else {
				preview.camPers.fov = preset.fov;
				preview.camPers.updateProjectionMatrix();
			}
		} else if (preview.camOrtho) {
			const span = Math.abs(preview.camOrtho.top - preview.camOrtho.bottom) || (preview.height / 40) || 10;
			preview.camOrtho.zoom = span / Math.max(0.5, preset.orthoHeight || 38);
			preview.camOrtho.updateProjectionMatrix();
		}

		preview.controls.update();
		if (typeof preview.render === 'function') preview.render();
		return true;
	}

	function computeModelBoundingBox(selectionOnly = false) {
		const box = new THREE.Box3();
		if (typeof Outliner !== 'undefined' && Array.isArray(Outliner.elements)) {
			const candidates = selectionOnly
				? Outliner.elements.filter((e) => e.selected && e.visibility !== false)
				: Outliner.elements.filter((e) => e.visibility !== false);
			const list = candidates.length ? candidates : Outliner.elements.filter((e) => e.visibility !== false);

			list.forEach((el) => {
				if (el && el.mesh && el.type !== 'locator' && el.type !== 'null_object' && el.type !== 'camera') {
					el.mesh.updateWorldMatrix(true, false);
					box.expandByObject(el.mesh);
				}
			});
		}
		if (box.isEmpty()) {
			// Standard Minecraft player bounding box (16x32x16 units)
			box.set(new THREE.Vector3(-8, 0, -8), new THREE.Vector3(8, 32, 8));
		}
		return box;
	}

	function frameModel(preset, selectionOnly = false) {
		const box = computeModelBoundingBox(selectionOnly);
		const center = new THREE.Vector3();
		const size = new THREE.Vector3();
		box.getCenter(center);
		box.getSize(size);

		preset.target = [roundTo(center.x, 2), roundTo(center.y, 2), roundTo(center.z, 2)];

		const aspect = clampInt(preset.width, 16, MAX_WEBGL_DIM) / clampInt(preset.height, 16, MAX_WEBGL_DIM);
		const maxXZ = Math.max(size.x, size.z, 4);
		const fitHeight = Math.max(size.y * 1.18, (maxXZ * 1.25) / Math.max(0.2, aspect), 8);

		preset.orthoHeight = roundTo(clamp(fitHeight, 1, 500), 2);
		const fovRad = (clamp(preset.fov || 35, 5, 140) * Math.PI) / 180;
		const dist = (fitHeight / 2) / Math.tan(fovRad / 2) + maxXZ * 0.5;
		preset.distance = roundTo(clamp(dist, 4, 2000), 2);

		syncPositionFromOrbit(preset);
	}

	// Viewport Frame Overlay
	const ViewportOverlay = {
		el: null,
		parentPreview: null,
		update() {
			const cfg = ConfigStore.data;
			if (!cfg || !cfg.showViewportOverlay) {
				this.remove();
				return;
			}
			const preview = Preview.selected;
			if (!preview || !preview.node) {
				this.remove();
				return;
			}
			if (!this.el || this.parentPreview !== preview) {
				this.remove();
				this.el = document.createElement('div');
				this.el.className = 'sm-viewport-overlay';
				this.el.innerHTML = `
					<div class="sm-vo-mask sm-vo-top"></div>
					<div class="sm-vo-mask sm-vo-bottom"></div>
					<div class="sm-vo-mask sm-vo-left"></div>
					<div class="sm-vo-mask sm-vo-right"></div>
					<div class="sm-vo-frame">
						<div class="sm-vo-crop"></div>
						<div class="sm-vo-badge"></div>
					</div>
				`;
				preview.node.appendChild(this.el);
				this.parentPreview = preview;
			}

			const preset = ConfigStore.getActivePreset();
			const pw = preview.node.clientWidth || preview.width || 1;
			const ph = preview.node.clientHeight || preview.height || 1;
			const targetAspect = preset.width / Math.max(1, preset.height);

			let fw = pw;
			let fh = ph;
			if (pw / ph > targetAspect) {
				fh = ph * 0.88;
				fw = fh * targetAspect;
			} else {
				fw = pw * 0.88;
				fh = fw / targetAspect;
			}
			const left = Math.round((pw - fw) / 2);
			const top = Math.round((ph - fh) / 2);
			const right = Math.max(0, Math.round(pw - left - fw));
			const bottom = Math.max(0, Math.round(ph - top - fh));

			const setRect = (sel, l, t, w, h) => {
				const node = this.el.querySelector(sel);
				if (!node) return;
				node.style.left = `${l}px`;
				node.style.top = `${t}px`;
				node.style.width = `${Math.max(0, w)}px`;
				node.style.height = `${Math.max(0, h)}px`;
			};

			setRect('.sm-vo-top', 0, 0, pw, top);
			setRect('.sm-vo-bottom', 0, top + fh, pw, bottom);
			setRect('.sm-vo-left', 0, top, left, fh);
			setRect('.sm-vo-right', left + fw, top, right, fh);
			setRect('.sm-vo-frame', left, top, fw, fh);

			const cropNode = this.el.querySelector('.sm-vo-crop');
			if (cropNode) {
				if (preset.cropEnabled) {
					const c = normalizeCrop(preset.crop);
					cropNode.style.display = 'block';
					cropNode.style.left = `${c.x1 * 100}%`;
					cropNode.style.top = `${c.y1 * 100}%`;
					cropNode.style.width = `${(c.x2 - c.x1) * 100}%`;
					cropNode.style.height = `${(c.y2 - c.y1) * 100}%`;
				} else {
					cropNode.style.display = 'none';
				}
			}
			const badge = this.el.querySelector('.sm-vo-badge');
			if (badge) {
				const outSize = getEffectiveOutputSize(preset);
				badge.textContent = `Sprite Maker: ${preset.name} • ${outSize.w}×${outSize.h}`;
			}
		},
		remove() {
			if (this.el && this.el.parentElement) {
				this.el.parentElement.removeChild(this.el);
			}
			this.el = null;
			this.parentPreview = null;
		},
	};

	// 3D Camera Frustum Gizmo
	const CameraGizmo = {
		update() {
			const cfg = ConfigStore.data;
			if (!cfg || !cfg.showCameraGizmo || typeof Canvas === 'undefined' || !Canvas.scene) {
				this.remove();
				return;
			}
			const preset = ConfigStore.getActivePreset();
			this.remove();

			const group = new THREE.Group();
			group.name = 'sprite_maker_camera_gizmo';

			const pos = new THREE.Vector3(...preset.position);
			const tar = new THREE.Vector3(...preset.target);
			const dir = new THREE.Vector3().subVectors(tar, pos);
			const dist = Math.max(0.5, dir.length());
			const forward = dir.clone().normalize();
			const up = new THREE.Vector3(0, 1, 0);
			if (Math.abs(forward.dot(up)) > 0.99) up.set(0, 0, 1);
			const right = new THREE.Vector3().crossVectors(forward, up).normalize();
			const camUp = new THREE.Vector3().crossVectors(right, forward).normalize();

			const aspect = preset.width / Math.max(1, preset.height);
			const halfH = preset.projection === 'orthographic'
				? Math.max(0.5, preset.orthoHeight) / 2
				: Math.tan((clamp(preset.fov, 5, 140) * Math.PI) / 360) * Math.min(dist, 24);
			const halfW = halfH * aspect;
			const coneDist = preset.projection === 'orthographic' ? Math.min(dist * 0.25, 12) : Math.min(dist, 24);

			const center = pos.clone().addScaledVector(forward, coneDist);
			const c1 = center.clone().addScaledVector(right, -halfW).addScaledVector(camUp, halfH);
			const c2 = center.clone().addScaledVector(right, halfW).addScaledVector(camUp, halfH);
			const c3 = center.clone().addScaledVector(right, halfW).addScaledVector(camUp, -halfH);
			const c4 = center.clone().addScaledVector(right, -halfW).addScaledVector(camUp, -halfH);

			const lineVerts = [
				pos, tar,
				pos, c1, pos, c2, pos, c3, pos, c4,
				c1, c2, c2, c3, c3, c4, c4, c1,
			];
			const positions = new Float32Array(lineVerts.length * 3);
			lineVerts.forEach((v, idx) => {
				positions[idx * 3] = v.x;
				positions[idx * 3 + 1] = v.y;
				positions[idx * 3 + 2] = v.z;
			});

			const lineGeo = new THREE.BufferGeometry();
			lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
			const lineMat = new THREE.LineBasicMaterial({ color: 0x3ea6ff });
			group.add(new THREE.LineSegments(lineGeo, lineMat));

			// Target crosshair
			const crossVerts = [
				tar.x - 1.5, tar.y, tar.z, tar.x + 1.5, tar.y, tar.z,
				tar.x, tar.y - 1.5, tar.z, tar.x, tar.y + 1.5, tar.z,
				tar.x, tar.y, tar.z - 1.5, tar.x, tar.y, tar.z + 1.5,
			];
			const crossGeo = new THREE.BufferGeometry();
			crossGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(crossVerts), 3));
			const crossMat = new THREE.LineBasicMaterial({ color: 0xffa726 });
			group.add(new THREE.LineSegments(crossGeo, crossMat));

			cameraGizmoGroup = group;
			Canvas.scene.add(group);
			if (Preview.selected && typeof Preview.selected.render === 'function') {
				Preview.selected.render();
			}
		},
		remove() {
			if (cameraGizmoGroup) {
				if (cameraGizmoGroup.parent) {
					cameraGizmoGroup.parent.remove(cameraGizmoGroup);
				}
				cameraGizmoGroup.traverse((child) => {
					if (child.geometry) child.geometry.dispose();
					if (child.material) child.material.dispose();
				});
				cameraGizmoGroup = null;
				if (Preview.selected && typeof Preview.selected.render === 'function') {
					Preview.selected.render();
				}
			}
		},
	};

	function updateSceneHelpers() {
		ViewportOverlay.update();
		CameraGizmo.update();
	}

	// =========================================================================
	// Export & Quick-Capture Workflows
	// =========================================================================

	function getEffectiveOutputSize(preset) {
		const w = clampInt(preset.width, 16, MAX_WEBGL_DIM);
		const h = clampInt(preset.height, 16, MAX_WEBGL_DIM);
		if (!preset.cropEnabled) return { w, h };
		const rect = getCropPixelRect(preset, w, h);
		if (preset.cropOutputMode === 'fit') return { w, h };
		if (preset.cropOutputMode === 'zoom') {
			const targetMax = Math.max(w, h);
			if (rect.w >= rect.h) {
				return { w: targetMax, h: Math.max(1, Math.round(targetMax * (rect.h / rect.w))) };
			}
			return { w: Math.max(1, Math.round(targetMax * (rect.w / rect.h))), h: targetMax };
		}
		return { w: rect.w, h: rect.h };
	}

	function buildFileName(preset, incrementCounter = false) {
		const cfg = ConfigStore.data;
		const pattern = cfg.fileNamePattern || '{project}_{preset}_{index}';
		const projectName = (typeof Project !== 'undefined' && Project && Project.name)
			? Project.name.replace(/\.(geo|bbmodel)$/i, '')
			: 'sprite';
		const idx = cfg.quickSaveCounter || 1;
		if (incrementCounter) {
			cfg.quickSaveCounter = idx + 1;
			ConfigStore.save();
		}
		const indexStr = String(idx).padStart(3, '0');
		const now = new Date();
		const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

		const raw = pattern
			.replace(/\{project\}/g, projectName)
			.replace(/\{preset\}/g, preset.name)
			.replace(/\{index\}/g, indexStr)
			.replace(/\{date\}/g, dateStr);
		return sanitizeFileName(raw);
	}

	function joinFsPath(folder, fileName) {
		const sep = folder.includes('\\') ? '\\' : '/';
		return folder.replace(/[\\/]+$/, '') + sep + fileName;
	}

	function saveSpriteDialog(preset) {
		const result = renderSprite(preset);
		const fileName = buildFileName(preset, false);
		Blockbench.export({
			resource_id: 'sprite_maker_png',
			extensions: ['png'],
			type: 'PNG Sprite',
			savetype: 'image',
			name: fileName,
			content: result.dataUrl,
		});
		return result;
	}

	function quickCaptureToFolder(preset) {
		const cfg = ConfigStore.data;
		if (typeof isApp !== 'undefined' && isApp && cfg.autoSaveFolder && typeof Blockbench.writeFile === 'function') {
			const result = renderSprite(preset);
			const fileName = buildFileName(preset, true) + '.png';
			const fullPath = joinFsPath(cfg.autoSaveFolder, fileName);
			try {
				Blockbench.writeFile(fullPath, {
					content: result.dataUrl,
					savetype: 'image',
				}, () => {
					Blockbench.showQuickMessage(`Спрайт сохранён: ${fileName} (${result.width}×${result.height})`, 2500);
				});
			} catch (err) {
				console.warn('[SpriteMaker] Не удалось записать в папку, открываю диалог сохранения:', err);
				saveSpriteDialog(preset);
			}
			return result;
		}
		return saveSpriteDialog(preset);
	}

	async function copySpriteToClipboard(preset) {
		const result = renderSprite(preset);
		if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') {
			Blockbench.showQuickMessage('Буфер обмена недоступен в этом окружении', 2200);
			return;
		}
		try {
			const resp = await fetch(result.dataUrl);
			const blob = await resp.blob();
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
			Blockbench.showQuickMessage(`Спрайт скопирован (${result.width}×${result.height})`, 2000);
		} catch (err) {
			console.error('[SpriteMaker] Ошибка копирования:', err);
			Blockbench.showQuickMessage('Не удалось скопировать в буфер обмена', 2200);
		}
	}

	function openSpriteAsTexture(preset) {
		const result = renderSprite(preset);
		if (typeof Codecs !== 'undefined' && Codecs.image && typeof Codecs.image.load === 'function') {
			Codecs.image.load(result.dataUrl, '', [result.width, result.height]);
			if (typeof Texture !== 'undefined' && Texture.all && Texture.all[0]) {
				Texture.all[0].name = buildFileName(preset, false);
			}
			Blockbench.showQuickMessage(`Открыто как текстура (${result.width}×${result.height})`, 2000);
		} else {
			Blockbench.showQuickMessage('Редактор текстур недоступен', 2000);
		}
	}

	async function batchCaptureAllPresets() {
		const cfg = ConfigStore.data;
		if (!cfg.presets.length) return;

		const useFolder = typeof isApp !== 'undefined' && isApp && cfg.autoSaveFolder && typeof Blockbench.writeFile === 'function';
		const archive = !useFolder && typeof JSZip !== 'undefined' ? new JSZip() : null;

		if (!useFolder && !archive) {
			Blockbench.showQuickMessage('Выберите папку для сохранения на вкладке Экспорт', 2500);
			return;
		}

		try {
			for (let i = 0; i < cfg.presets.length; i++) {
				const preset = cfg.presets[i];
				if (typeof Blockbench.setProgress === 'function') {
					Blockbench.setProgress((i + 1) / cfg.presets.length);
				}
				const result = renderSprite(preset);
				const fileName = `${String(i + 1).padStart(2, '0')}_${buildFileName(preset, false)}.png`;

				if (useFolder) {
					const fullPath = joinFsPath(cfg.autoSaveFolder, fileName);
					await new Promise((resolve) => {
						Blockbench.writeFile(fullPath, { content: result.dataUrl, savetype: 'image' }, resolve);
					});
				} else {
					archive.file(fileName, result.dataUrl.replace(/^data:image\/png;base64,/, ''), { base64: true });
				}
				await new Promise((r) => setTimeout(r, 0));
			}

			if (useFolder) {
				Blockbench.showQuickMessage(`Сохранено ${cfg.presets.length} спрайтов в папку`, 2600);
			} else {
				const blob = await archive.generateAsync({ type: 'blob' });
				Blockbench.export({
					resource_id: 'sprite_maker_zip',
					type: 'Zip Archive',
					extensions: ['zip'],
					name: sanitizeFileName((typeof Project !== 'undefined' && Project?.name) || 'sprites') + '_batch',
					content: blob,
					savetype: 'zip',
				});
			}
		} finally {
			if (typeof Blockbench.setProgress === 'function') {
				Blockbench.setProgress(0);
			}
		}
	}

	// =========================================================================
	// Studio Dialog UI
	// =========================================================================

	const STUDIO_CSS = `
		.sm-studio {
			display: grid;
			grid-template-columns: minmax(360px, 1.15fr) 395px;
			gap: 12px;
			height: 620px;
			max-height: 76vh;
			color: var(--color-text);
			user-select: none;
		}
		@media (max-width: 860px) {
			.sm-studio {
				grid-template-columns: 1fr;
				height: auto;
				max-height: none;
			}
		}
		.sm-left {
			display: flex;
			flex-direction: column;
			gap: 8px;
			min-width: 0;
			min-height: 0;
		}
		.sm-toolbar {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 6px;
			padding: 6px 8px;
			background: var(--color-dark);
			border: 1px solid var(--color-border);
		}
		.sm-seg {
			display: inline-flex;
			border: 1px solid var(--color-border);
			overflow: hidden;
		}
		.sm-seg button {
			background: var(--color-button);
			color: var(--color-text);
			border: none;
			padding: 4px 9px;
			font-size: 12px;
			cursor: pointer;
			min-width: 0;
		}
		.sm-seg button.active {
			background: var(--color-accent);
			color: #ffffff;
		}
		.sm-stage {
			position: relative;
			flex: 1 1 auto;
			min-height: 300px;
			border: 1px solid var(--color-border);
			display: flex;
			align-items: center;
			justify-content: center;
			overflow: hidden;
			cursor: grab;
		}
		.sm-stage.mode-frame {
			cursor: crosshair;
		}
		.sm-stage.bg-checker {
			background-color: #252830;
			background-image:
				linear-gradient(45deg, #323640 25%, transparent 25%),
				linear-gradient(-45deg, #323640 25%, transparent 25%),
				linear-gradient(45deg, transparent 75%, #323640 75%),
				linear-gradient(-45deg, transparent 75%, #323640 75%);
			background-size: 20px 20px;
			background-position: 0 0, 0 10px, 10px -10px, -10px 0;
		}
		.sm-stage.bg-dark {
			background: #14161a;
		}
		.sm-stage.bg-light {
			background: #e9edf3;
		}
		.sm-stage-inner {
			position: relative;
			display: inline-block;
			line-height: 0;
			box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
		}
		.sm-stage-img {
			display: block;
			max-width: 100%;
			max-height: 100%;
			image-rendering: pixelated;
			pointer-events: none;
		}
		.sm-guides {
			position: absolute;
			inset: 0;
			pointer-events: none;
			display: none;
		}
		.sm-guides.visible {
			display: block;
		}
		.sm-guides::before {
			content: '';
			position: absolute;
			inset: 0;
			background:
				linear-gradient(to right, transparent 33.2%, rgba(255,255,255,0.22) 33.3%, transparent 33.6%, transparent 66.5%, rgba(255,255,255,0.22) 66.6%, transparent 66.9%),
				linear-gradient(to bottom, transparent 33.2%, rgba(255,255,255,0.22) 33.3%, transparent 33.6%, transparent 66.5%, rgba(255,255,255,0.22) 66.6%, transparent 66.9%);
		}
		.sm-crop-layer {
			position: absolute;
			inset: 0;
			pointer-events: none;
		}
		.sm-crop-mask {
			position: absolute;
			background: rgba(0, 0, 0, 0.52);
			pointer-events: none;
		}
		.sm-crop-box {
			position: absolute;
			border: 2px solid var(--color-accent);
			box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.65);
			pointer-events: auto;
			cursor: move;
		}
		.sm-crop-handle {
			position: absolute;
			width: 10px;
			height: 10px;
			background: #ffffff;
			border: 2px solid var(--color-accent);
			border-radius: 2px;
			box-sizing: border-box;
			pointer-events: auto;
		}
		.sm-crop-handle[data-h="nw"] { left: -5px; top: -5px; cursor: nwse-resize; }
		.sm-crop-handle[data-h="n"]  { left: calc(50% - 5px); top: -5px; cursor: ns-resize; }
		.sm-crop-handle[data-h="ne"] { right: -5px; top: -5px; cursor: nesw-resize; }
		.sm-crop-handle[data-h="e"]  { right: -5px; top: calc(50% - 5px); cursor: ew-resize; }
		.sm-crop-handle[data-h="se"] { right: -5px; bottom: -5px; cursor: nwse-resize; }
		.sm-crop-handle[data-h="s"]  { left: calc(50% - 5px); bottom: -5px; cursor: ns-resize; }
		.sm-crop-handle[data-h="sw"] { left: -5px; bottom: -5px; cursor: nesw-resize; }
		.sm-crop-handle[data-h="w"]  { left: -5px; top: calc(50% - 5px); cursor: ew-resize; }
		.sm-stage-badge {
			position: absolute;
			left: 8px;
			bottom: 8px;
			padding: 3px 8px;
			font-size: 11px;
			background: rgba(15, 17, 22, 0.84);
			color: #f0f4fa;
			border: 1px solid rgba(255, 255, 255, 0.16);
			pointer-events: none;
		}
		.sm-stage-hint {
			position: absolute;
			right: 8px;
			bottom: 8px;
			padding: 3px 8px;
			font-size: 11px;
			background: rgba(15, 17, 22, 0.72);
			color: #c5cedb;
			pointer-events: none;
		}
		.sm-actions-bar {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 6px;
			padding: 6px 8px;
			background: var(--color-dark);
			border: 1px solid var(--color-border);
		}
		.sm-actions-bar button.primary {
			background: var(--color-accent);
			color: #ffffff;
			font-weight: 600;
		}
		.sm-right {
			display: flex;
			flex-direction: column;
			gap: 8px;
			min-width: 0;
			min-height: 0;
		}
		.sm-preset-bar {
			display: flex;
			align-items: center;
			gap: 4px;
			padding: 6px;
			background: var(--color-dark);
			border: 1px solid var(--color-border);
		}
		.sm-preset-bar select {
			flex: 1 1 auto;
			min-width: 0;
		}
		.sm-status-line {
			display: flex;
			justify-content: space-between;
			align-items: center;
			font-size: 11px;
			color: var(--color-subtle_text);
			padding: 0 2px;
		}
		.sm-tabs {
			display: grid;
			grid-template-columns: repeat(4, 1fr);
			border: 1px solid var(--color-border);
		}
		.sm-tabs button {
			background: var(--color-dark);
			color: var(--color-subtle_text);
			border: none;
			border-right: 1px solid var(--color-border);
			padding: 6px 4px;
			font-size: 12px;
			cursor: pointer;
			min-width: 0;
		}
		.sm-tabs button:last-child {
			border-right: none;
		}
		.sm-tabs button.active {
			background: var(--color-ui);
			color: var(--color-text);
			box-shadow: inset 0 -2px 0 var(--color-accent);
			font-weight: 600;
		}
		.sm-tab-body {
			flex: 1 1 auto;
			overflow-y: auto;
			padding: 10px;
			background: var(--color-dark);
			border: 1px solid var(--color-border);
			display: flex;
			flex-direction: column;
			gap: 10px;
		}
		.sm-tab-pane {
			display: none;
			flex-direction: column;
			gap: 10px;
		}
		.sm-tab-pane.active {
			display: flex;
		}
		.sm-section-title {
			font-size: 11px;
			font-weight: 600;
			text-transform: uppercase;
			letter-spacing: 0.4px;
			color: var(--color-subtle_text);
			border-bottom: 1px solid var(--color-border);
			padding-bottom: 3px;
			margin-top: 2px;
		}
		.sm-btn-grid {
			display: grid;
			grid-template-columns: repeat(2, 1fr);
			gap: 5px;
		}
		.sm-btn-grid.cols-4 {
			grid-template-columns: repeat(4, 1fr);
		}
		.sm-btn-grid.cols-5 {
			grid-template-columns: repeat(5, 1fr);
		}
		.sm-btn-grid button, .sm-inline-btns button {
			padding: 4px 6px;
			font-size: 12px;
			min-width: 0;
		}
		.sm-row {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 8px;
		}
		.sm-row > label {
			font-size: 12px;
			color: var(--color-text);
			flex: 0 0 auto;
		}
		.sm-slider-row {
			display: grid;
			grid-template-columns: 115px 1fr 64px;
			align-items: center;
			gap: 6px;
		}
		.sm-slider-row label {
			font-size: 12px;
		}
		.sm-slider-row input[type="range"] {
			width: 100%;
			margin: 0;
		}
		.sm-xyz-row {
			display: grid;
			grid-template-columns: 78px 1fr 1fr 1fr;
			align-items: center;
			gap: 4px;
		}
		.sm-xyz-row label {
			font-size: 12px;
		}
		.sm-input {
			background: var(--color-back);
			color: var(--color-text);
			border: 1px solid var(--color-border);
			padding: 3px 6px;
			font-size: 12px;
			width: 100%;
			box-sizing: border-box;
		}
		.sm-crop-inputs {
			display: grid;
			grid-template-columns: repeat(2, 1fr);
			gap: 6px;
		}
		.sm-crop-field {
			display: flex;
			align-items: center;
			gap: 6px;
		}
		.sm-crop-field label {
			width: 56px;
			font-size: 12px;
			color: var(--color-subtle_text);
		}
		.sm-note {
			font-size: 11px;
			line-height: 1.45;
			color: var(--color-subtle_text);
			background: var(--color-back);
			border: 1px solid var(--color-border);
			padding: 8px;
		}
		.sm-check {
			display: flex;
			align-items: center;
			gap: 6px;
			font-size: 12px;
			cursor: pointer;
		}
		.sm-viewport-overlay {
			position: absolute;
			inset: 0;
			pointer-events: none;
			z-index: 4;
			overflow: hidden;
		}
		.sm-vo-mask {
			position: absolute;
			background: rgba(8, 10, 14, 0.56);
		}
		.sm-vo-frame {
			position: absolute;
			border: 2px dashed #3ea6ff;
			box-sizing: border-box;
		}
		.sm-vo-crop {
			position: absolute;
			border: 2px solid #ffb74d;
			box-sizing: border-box;
		}
		.sm-vo-badge {
			position: absolute;
			left: 6px;
			top: 6px;
			padding: 2px 7px;
			font-size: 11px;
			background: rgba(15, 17, 22, 0.85);
			color: #ffffff;
			border: 1px solid rgba(62, 166, 255, 0.7);
		}
	`;

	let studioDialog = null;
	let studioCssRef = null;
	let studioWindowResizeHandler = null;

	function openStudioDialog() {
		if (studioDialog) {
			studioDialog.show();
			return;
		}

		ConfigStore.load();
		const state = {
			viewMode: 'frame', // 'frame' | 'final'
			mouseMode: 'camera', // 'camera' | 'frame'
			backdrop: 'checker', // 'checker' | 'dark' | 'light'
			showGuides: true,
			activeTab: 'camera', // 'camera' | 'frame' | 'render' | 'export'
			renderScheduled: false,
			lastPreviewDataUrl: '',
			lastPreviewW: 512,
			lastPreviewH: 512,
			drag: null,
		};

		const root = document.createElement('div');
		root.className = 'sm-studio';
		root.innerHTML = `
			<div class="sm-left">
				<div class="sm-toolbar">
					<div class="sm-seg" data-grp="viewMode">
						<button type="button" data-val="frame" class="active">Камера + Рамка</button>
						<button type="button" data-val="final">Итог PNG</button>
					</div>
					<div class="sm-seg" data-grp="mouseMode">
						<button type="button" data-val="camera" class="active">Мышь: Камера</button>
						<button type="button" data-val="frame">Мышь: Рамка</button>
					</div>
					<div class="sm-seg" data-grp="backdrop">
						<button type="button" data-val="checker" class="active">Шахматка</button>
						<button type="button" data-val="dark">Тёмн.</button>
						<button type="button" data-val="light">Светл.</button>
					</div>
					<button type="button" class="sm-btn-guides">Сетка 3×3</button>
					<button type="button" class="sm-btn-refresh" title="Обновить превью">↻</button>
				</div>

				<div class="sm-stage bg-checker">
					<div class="sm-stage-inner">
						<img class="sm-stage-img" alt="Sprite Preview" />
						<div class="sm-guides visible"></div>
						<div class="sm-crop-layer">
							<div class="sm-crop-mask sm-cm-t"></div>
							<div class="sm-crop-mask sm-cm-b"></div>
							<div class="sm-crop-mask sm-cm-l"></div>
							<div class="sm-crop-mask sm-cm-r"></div>
							<div class="sm-crop-box">
								<div class="sm-crop-handle" data-h="nw"></div>
								<div class="sm-crop-handle" data-h="n"></div>
								<div class="sm-crop-handle" data-h="ne"></div>
								<div class="sm-crop-handle" data-h="e"></div>
								<div class="sm-crop-handle" data-h="se"></div>
								<div class="sm-crop-handle" data-h="s"></div>
								<div class="sm-crop-handle" data-h="sw"></div>
								<div class="sm-crop-handle" data-h="w"></div>
							</div>
						</div>
					</div>
					<div class="sm-stage-badge">512 × 512 px</div>
					<div class="sm-stage-hint">ЛКМ: орбита • Shift+ЛКМ: сдвиг • Колесо: зум</div>
				</div>

				<div class="sm-actions-bar">
					<button type="button" class="primary sm-act-save">Сохранить PNG...</button>
					<button type="button" class="sm-act-quick">В папку</button>
					<button type="button" class="sm-act-copy">Копировать</button>
					<button type="button" class="sm-act-tex">В текстуру</button>
					<label class="sm-check" style="margin-left:auto">
						<input type="checkbox" class="sm-chk-overlay" /> Рамка во вьюпорте
					</label>
					<label class="sm-check">
						<input type="checkbox" class="sm-chk-gizmo" /> Камера в 3D
					</label>
				</div>
			</div>

			<div class="sm-right">
				<div class="sm-preset-bar">
					<select class="sm-input sm-preset-select"></select>
					<button type="button" class="sm-p-new" title="Новый пресет">+</button>
					<button type="button" class="sm-p-dup" title="Копировать пресет">Копия</button>
					<button type="button" class="sm-p-ren" title="Переименовать пресет">Переим.</button>
					<button type="button" class="sm-p-del" title="Удалить пресет">Удал.</button>
				</div>
				<div class="sm-status-line">
					<span class="sm-save-status">Конфиг сохранён ✓</span>
					<span class="sm-out-summary">PNG • Прозрачный фон</span>
				</div>

				<div class="sm-tabs">
					<button type="button" data-tab="camera" class="active">Камера</button>
					<button type="button" data-tab="frame">Рамка</button>
					<button type="button" data-tab="render">Свет</button>
					<button type="button" data-tab="export">Конфиг</button>
				</div>

				<div class="sm-tab-body">
					<!-- TAB 1: CAMERA -->
					<div class="sm-tab-pane active" data-pane="camera">
						<div class="sm-section-title">Синхронизация и автокадр</div>
						<div class="sm-btn-grid cols-4">
							<button type="button" class="sm-cam-from-vp">Из вьюпорта</button>
							<button type="button" class="sm-cam-to-vp">Во вьюпорт</button>
							<button type="button" class="sm-cam-frame-all">На модель</button>
							<button type="button" class="sm-cam-frame-sel">На выдел.</button>
						</div>

						<div class="sm-section-title">Сторона и ракурс</div>
						<div class="sm-btn-grid cols-5">
							<button type="button" data-angle="front">Спереди</button>
							<button type="button" data-angle="back">Сзади</button>
							<button type="button" data-angle="right">Прав.</button>
							<button type="button" data-angle="left">Лев.</button>
							<button type="button" data-angle="top">Сверх.</button>
							<button type="button" data-angle="bottom">Снизу</button>
							<button type="button" data-angle="q34r">3/4 Пр.</button>
							<button type="button" data-angle="q34l">3/4 Лев.</button>
							<button type="button" data-angle="isor">Изо Пр.</button>
							<button type="button" data-angle="isol">Изо Лев.</button>
						</div>
						<div class="sm-btn-grid cols-5">
							<button type="button" data-yaw-step="-45">-45°</button>
							<button type="button" data-yaw-step="-15">-15°</button>
							<button type="button" data-yaw-step="15">+15°</button>
							<button type="button" data-yaw-step="45">+45°</button>
							<button type="button" data-yaw-flip="1">⇄ Зерк.</button>
						</div>

						<div class="sm-section-title">Проекция и положение</div>
						<div class="sm-row">
							<label>Проекция</label>
							<div class="sm-seg" data-grp="projection">
								<button type="button" data-val="orthographic" class="active">Ортография (2D)</button>
								<button type="button" data-val="perspective">Перспектива (3D)</button>
							</div>
						</div>

						<div class="sm-slider-row sm-row-ortho">
							<label>Масштаб (юниты)</label>
							<input type="range" class="sm-in-ortho-r" min="4" max="160" step="0.5" />
							<input type="number" class="sm-input sm-in-ortho" min="1" max="500" step="0.5" />
						</div>
						<div class="sm-slider-row sm-row-fov" style="display:none">
							<label>FOV (°)</label>
							<input type="range" class="sm-in-fov-r" min="10" max="120" step="0.5" />
							<input type="number" class="sm-input sm-in-fov" min="5" max="140" step="0.5" />
						</div>
						<div class="sm-slider-row">
							<label>Поворот (Yaw °)</label>
							<input type="range" class="sm-in-yaw-r" min="-180" max="180" step="1" />
							<input type="number" class="sm-input sm-in-yaw" min="-180" max="180" step="0.5" />
						</div>
						<div class="sm-slider-row">
							<label>Наклон (Pitch °)</label>
							<input type="range" class="sm-in-pitch-r" min="-89" max="89" step="1" />
							<input type="number" class="sm-input sm-in-pitch" min="-89.9" max="89.9" step="0.5" />
						</div>
						<div class="sm-slider-row">
							<label>Дистанция</label>
							<input type="range" class="sm-in-dist-r" min="4" max="250" step="0.5" />
							<input type="number" class="sm-input sm-in-dist" min="0.5" max="2000" step="0.5" />
						</div>
						<div class="sm-slider-row">
							<label>Крен (Roll °)</label>
							<input type="range" class="sm-in-roll-r" min="-180" max="180" step="1" />
							<input type="number" class="sm-input sm-in-roll" min="-180" max="180" step="0.5" />
						</div>

						<div class="sm-section-title">Точные координаты (X / Y / Z)</div>
						<div class="sm-xyz-row">
							<label>Позиция</label>
							<input type="number" class="sm-input sm-pos-x" step="0.5" title="Camera X" />
							<input type="number" class="sm-input sm-pos-y" step="0.5" title="Camera Y" />
							<input type="number" class="sm-input sm-pos-z" step="0.5" title="Camera Z" />
						</div>
						<div class="sm-xyz-row">
							<label>Цель (Target)</label>
							<input type="number" class="sm-input sm-tar-x" step="0.5" title="Target X" />
							<input type="number" class="sm-input sm-tar-y" step="0.5" title="Target Y" />
							<input type="number" class="sm-input sm-tar-z" step="0.5" title="Target Z" />
						</div>
					</div>

					<!-- TAB 2: FRAME & CROP -->
					<div class="sm-tab-pane" data-pane="frame">
						<div class="sm-section-title">Размер выходного кадра (px)</div>
						<div class="sm-row">
							<label>Ширина × Высота</label>
							<div style="display:flex;align-items:center;gap:4px;flex:1">
								<input type="number" class="sm-input sm-in-w" min="16" max="4096" step="1" />
								<span>×</span>
								<input type="number" class="sm-input sm-in-h" min="16" max="4096" step="1" />
							</div>
						</div>
						<label class="sm-check">
							<input type="checkbox" class="sm-in-lock-aspect" /> Сохранять пропорции при изменении W/H
						</label>
						<div class="sm-btn-grid cols-5">
							<button type="button" data-size="64x64">64</button>
							<button type="button" data-size="128x128">128</button>
							<button type="button" data-size="256x256">256</button>
							<button type="button" data-size="512x512">512</button>
							<button type="button" data-size="512x768">512×768</button>
						</div>

						<div class="sm-section-title">Настраиваемая рамка фото (Откуда → Докуда)</div>
						<label class="sm-check">
							<input type="checkbox" class="sm-in-crop-enabled" /> Включить рамку обрезки (можно тянуть на превью)
						</label>
						<div class="sm-crop-inputs">
							<div class="sm-crop-field"><label>От X:</label><input type="number" class="sm-input sm-crop-x1" min="0" step="1" /></div>
							<div class="sm-crop-field"><label>От Y:</label><input type="number" class="sm-input sm-crop-y1" min="0" step="1" /></div>
							<div class="sm-crop-field"><label>До X:</label><input type="number" class="sm-input sm-crop-x2" min="1" step="1" /></div>
							<div class="sm-crop-field"><label>До Y:</label><input type="number" class="sm-input sm-crop-y2" min="1" step="1" /></div>
							<div class="sm-crop-field"><label>Ширина:</label><input type="number" class="sm-input sm-crop-w" min="1" step="1" /></div>
							<div class="sm-crop-field"><label>Высота:</label><input type="number" class="sm-input sm-crop-h" min="1" step="1" /></div>
						</div>
						<div class="sm-btn-grid cols-4" style="grid-template-columns:1.3fr 1fr 1fr">
							<button type="button" class="sm-crop-fit-model">По модели</button>
							<button type="button" class="sm-crop-center">По центру</button>
							<button type="button" class="sm-crop-reset">Весь кадр</button>
						</div>
						<div class="sm-row">
							<label>Режим рамки</label>
							<select class="sm-input sm-in-crop-mode" style="max-width:210px">
								<option value="exact">Точный размер рамки (px)</option>
								<option value="fit">Вписать рамку в W×H</option>
								<option value="zoom">Зум-рендер области (макс. чёткость)</option>
							</select>
						</div>

						<div class="sm-section-title">Автообрезка прозрачных полей</div>
						<label class="sm-check">
							<input type="checkbox" class="sm-in-autocrop" /> Обрезать пустые края автоматически
						</label>
						<div class="sm-row">
							<label>Отступ (Padding px)</label>
							<input type="number" class="sm-input sm-in-autocrop-pad" min="0" max="256" step="1" style="max-width:90px" />
						</div>
					</div>

					<!-- TAB 3: RENDER & SHADING -->
					<div class="sm-tab-pane" data-pane="render">
						<div class="sm-section-title">Освещение и шейдинг</div>
						<label class="sm-check">
							<input type="checkbox" class="sm-in-shading" /> Включить шейдинг (Shading)
						</label>
						<div class="sm-slider-row">
							<label>Яркость света</label>
							<input type="range" class="sm-in-bright-r" min="0" max="100" step="1" />
							<input type="number" class="sm-input sm-in-bright" min="0" max="100" step="1" />
						</div>
						<div class="sm-row">
							<label>Сторона света</label>
							<select class="sm-input sm-in-light-side" style="max-width:200px">
								<option value="0">0 — Сверху (стандарт)</option>
								<option value="1">1 — Юг (+Z)</option>
								<option value="2">2 — Север (-Z)</option>
								<option value="3">3 — Восток (+X)</option>
								<option value="4">4 — Запад (-X)</option>
								<option value="5">5 — Снизу (-Y)</option>
							</select>
						</div>
						<div class="sm-row">
							<label>Цвет света</label>
							<div style="display:flex;gap:6px;align-items:center">
								<input type="color" class="sm-in-light-color" value="#ffffff" />
								<button type="button" class="sm-light-reset">Сброс</button>
							</div>
						</div>

						<div class="sm-section-title">Качество краёв PNG</div>
						<div class="sm-row">
							<label>Сглаживание (AA)</label>
							<select class="sm-input sm-in-aa" style="max-width:200px">
								<option value="off">Выкл (жёсткий пиксель-арт)</option>
								<option value="msaa">MSAA (аппаратное)</option>
								<option value="ssaa2">SSAA 2× (чёткий спрайт)</option>
								<option value="ssaa4">SSAA 4× (макс. качество)</option>
							</select>
						</div>
						<div class="sm-row">
							<label>Пикселизация</label>
							<select class="sm-input sm-in-pixelate" style="max-width:200px">
								<option value="1">1× (без пикселизации)</option>
								<option value="2">2× пиксели</option>
								<option value="3">3× пиксели</option>
								<option value="4">4× пиксели</option>
								<option value="8">8× пиксели</option>
							</select>
						</div>

						<div class="sm-note">
							<b>Чистый рендер спрайта:</b> при снимке автоматически убираются фон/скайдбокс, туман, сетка, оси, пивоты, рамки выделения, локаторы, референсы и фоновые превью-сцены. Выходной файл — чистый PNG с альфа-каналом.
						</div>
					</div>

					<!-- TAB 4: CONFIG & EXPORT -->
					<div class="sm-tab-pane" data-pane="export">
						<div class="sm-section-title">Быстрое сохранение в папку (Desktop)</div>
						<div class="sm-row" style="gap:4px">
							<input type="text" class="sm-input sm-in-folder" readonly placeholder="Папка не выбрана (откроется диалог сохранения)" />
						</div>
						<div class="sm-btn-grid">
							<button type="button" class="sm-exp-pick-folder">Выбрать папку...</button>
							<button type="button" class="sm-exp-clear-folder">Очистить папку</button>
						</div>

						<div class="sm-section-title">Шаблон имени файла</div>
						<input type="text" class="sm-input sm-in-pattern" />
						<div class="sm-status-line">
							<span class="sm-name-preview">Пример: sprite_001.png</span>
							<button type="button" class="sm-exp-reset-idx">Счётчик #1</button>
						</div>
						<div class="sm-note">
							Плейсхолдеры: <code>{project}</code>, <code>{preset}</code>, <code>{index}</code>, <code>{date}</code>
						</div>

						<div class="sm-section-title">Пакетный экспорт</div>
						<button type="button" class="sm-exp-batch">Снять все пресеты (в папку / ZIP)</button>

						<div class="sm-section-title">Конфиг для других моделей и бэкапа</div>
						<div class="sm-btn-grid">
							<button type="button" class="sm-cfg-export">Экспорт конфига (.json)</button>
							<button type="button" class="sm-cfg-import">Импорт конфига (.json)</button>
							<button type="button" class="sm-cfg-export-one">Экспорт текущего пресета</button>
							<button type="button" class="sm-cfg-reset">Сбросить по умолчанию</button>
						</div>
					</div>
				</div>
			</div>
		`;

		const q = (sel) => root.querySelector(sel);
		const qa = (sel) => Array.from(root.querySelectorAll(sel));

		const stage = q('.sm-stage');
		const stageInner = q('.sm-stage-inner');
		const stageImg = q('.sm-stage-img');
		const guidesEl = q('.sm-guides');
		const cropLayer = q('.sm-crop-layer');
		const cropBox = q('.sm-crop-box');
		const stageBadge = q('.sm-stage-badge');
		const saveStatus = q('.sm-save-status');

		function markSaved() {
			ConfigStore.save();
			updateSceneHelpers();
			if (saveStatus) {
				saveStatus.textContent = 'Конфиг сохранён ✓';
			}
		}

		function updateCropOverlayDOM() {
			const preset = ConfigStore.getActivePreset();
			const showCropUI = state.viewMode === 'frame' && preset.cropEnabled;
			cropLayer.style.display = showCropUI ? 'block' : 'none';
			if (!showCropUI) return;

			const c = normalizeCrop(preset.crop);
			const l = c.x1 * 100;
			const t = c.y1 * 100;
			const w = (c.x2 - c.x1) * 100;
			const h = (c.y2 - c.y1) * 100;
			const r = 100 - c.x2 * 100;
			const b = 100 - c.y2 * 100;

			cropBox.style.left = `${l}%`;
			cropBox.style.top = `${t}%`;
			cropBox.style.width = `${w}%`;
			cropBox.style.height = `${h}%`;

			const cmT = q('.sm-cm-t');
			const cmB = q('.sm-cm-b');
			const cmL = q('.sm-cm-l');
			const cmR = q('.sm-cm-r');
			cmT.style.cssText = `left:0;top:0;width:100%;height:${t}%`;
			cmB.style.cssText = `left:0;bottom:0;width:100%;height:${b}%`;
			cmL.style.cssText = `left:0;top:${t}%;width:${l}%;height:${h}%`;
			cmR.style.cssText = `right:0;top:${t}%;width:${r}%;height:${h}%`;
		}

		function updateBadge() {
			const preset = ConfigStore.getActivePreset();
			const out = getEffectiveOutputSize(preset);
			if (state.viewMode === 'frame' && preset.cropEnabled) {
				const rect = getCropPixelRect(preset, preset.width, preset.height);
				stageBadge.textContent = `Рамка: (${rect.x}, ${rect.y}) → (${rect.x2}, ${rect.y2}) • Выход: ${out.w}×${out.h} px`;
			} else {
				stageBadge.textContent = `Выход: ${out.w}×${out.h} px • ${preset.projection === 'orthographic' ? 'Орто' : 'Персп.'}`;
			}
			const summary = q('.sm-out-summary');
			if (summary) {
				summary.textContent = `${out.w}×${out.h} px • ${preset.shading ? 'Шейдинг ВКЛ' : 'Без шейдинга'}`;
			}
		}

		function fitStageImageBox() {
			const stageW = Math.max(120, stage.clientWidth - 20);
			const stageH = Math.max(120, stage.clientHeight - 20);
			const aspect = state.lastPreviewW / Math.max(1, state.lastPreviewH);
			let dw = stageW;
			let dh = dw / aspect;
			if (dh > stageH) {
				dh = stageH;
				dw = dh * aspect;
			}
			stageInner.style.width = `${Math.round(dw)}px`;
			stageInner.style.height = `${Math.round(dh)}px`;
			stageImg.style.width = `${Math.round(dw)}px`;
			stageImg.style.height = `${Math.round(dh)}px`;
		}

		function renderPreviewNow() {
			state.renderScheduled = false;
			if (!studioDialog) return;
			const preset = ConfigStore.getActivePreset();
			try {
				const fullFrame = state.viewMode === 'frame';
				const res = renderSprite(preset, {
					previewMaxDim: 560,
					fullFrameForEditor: fullFrame,
				});
				state.lastPreviewDataUrl = res.dataUrl;
				state.lastPreviewW = res.width;
				state.lastPreviewH = res.height;
				stageImg.src = res.dataUrl;
				fitStageImageBox();
				updateCropOverlayDOM();
				updateBadge();
			} catch (err) {
				console.error('[SpriteMaker] Ошибка рендера превью:', err);
			}
		}

		function schedulePreview() {
			updateCropOverlayDOM();
			updateBadge();
			if (state.renderScheduled) return;
			state.renderScheduled = true;
			requestAnimationFrame(renderPreviewNow);
		}

		function syncCropFieldsToPreset(preset) {
			const rect = getCropPixelRect(preset, preset.width, preset.height);
			q('.sm-crop-x1').value = rect.x;
			q('.sm-crop-y1').value = rect.y;
			q('.sm-crop-x2').value = rect.x2;
			q('.sm-crop-y2').value = rect.y2;
			q('.sm-crop-w').value = rect.w;
			q('.sm-crop-h').value = rect.h;
			q('.sm-crop-x1').max = preset.width - 1;
			q('.sm-crop-y1').max = preset.height - 1;
			q('.sm-crop-x2').max = preset.width;
			q('.sm-crop-y2').max = preset.height;
			q('.sm-crop-w').max = preset.width;
			q('.sm-crop-h').max = preset.height;
		}

		function syncUIFromPreset() {
			const cfg = ConfigStore.data;
			const preset = ConfigStore.getActivePreset();

			// Preset dropdown
			const sel = q('.sm-preset-select');
			sel.innerHTML = '';
			cfg.presets.forEach((p) => {
				const opt = document.createElement('option');
				opt.value = p.id;
				opt.textContent = p.name;
				if (p.id === preset.id) opt.selected = true;
				sel.appendChild(opt);
			});

			// Projection buttons & row visibility
			qa('[data-grp="projection"] button').forEach((b) => {
				b.classList.toggle('active', b.dataset.val === preset.projection);
			});
			q('.sm-row-ortho').style.display = preset.projection === 'orthographic' ? 'grid' : 'none';
			q('.sm-row-fov').style.display = preset.projection === 'perspective' ? 'grid' : 'none';

			q('.sm-in-ortho-r').value = clamp(preset.orthoHeight, 4, 160);
			q('.sm-in-ortho').value = preset.orthoHeight;
			q('.sm-in-fov-r').value = clamp(preset.fov, 10, 120);
			q('.sm-in-fov').value = preset.fov;

			q('.sm-in-yaw-r').value = clamp(preset.yaw, -180, 180);
			q('.sm-in-yaw').value = preset.yaw;
			q('.sm-in-pitch-r').value = clamp(preset.pitch, -89, 89);
			q('.sm-in-pitch').value = preset.pitch;
			q('.sm-in-dist-r').value = clamp(preset.distance, 4, 250);
			q('.sm-in-dist').value = preset.distance;
			q('.sm-in-roll-r').value = clamp(preset.roll, -180, 180);
			q('.sm-in-roll').value = preset.roll;

			q('.sm-pos-x').value = preset.position[0];
			q('.sm-pos-y').value = preset.position[1];
			q('.sm-pos-z').value = preset.position[2];
			q('.sm-tar-x').value = preset.target[0];
			q('.sm-tar-y').value = preset.target[1];
			q('.sm-tar-z').value = preset.target[2];

			q('.sm-in-w').value = preset.width;
			q('.sm-in-h').value = preset.height;
			q('.sm-in-lock-aspect').checked = preset.lockAspect;
			q('.sm-in-crop-enabled').checked = preset.cropEnabled;
			q('.sm-in-crop-mode').value = preset.cropOutputMode;
			q('.sm-in-autocrop').checked = preset.autoCrop;
			q('.sm-in-autocrop-pad').value = preset.autoCropPadding;
			syncCropFieldsToPreset(preset);

			q('.sm-in-shading').checked = preset.shading;
			q('.sm-in-bright-r').value = preset.brightness;
			q('.sm-in-bright').value = preset.brightness;
			q('.sm-in-light-side').value = String(preset.lightSide);
			q('.sm-in-light-color').value = sanitizeHexColor(preset.lightColor);
			q('.sm-in-aa').value = preset.antiAliasing;
			q('.sm-in-pixelate').value = String(preset.pixelate);

			q('.sm-in-folder').value = cfg.autoSaveFolder || '';
			q('.sm-in-pattern').value = cfg.fileNamePattern || '{project}_{preset}_{index}';
			q('.sm-name-preview').textContent = `Пример: ${buildFileName(preset, false)}.png`;
			q('.sm-chk-overlay').checked = cfg.showViewportOverlay;
			q('.sm-chk-gizmo').checked = cfg.showCameraGizmo;

			updateCropOverlayDOM();
			updateBadge();
		}

		// --- Toolbar & Tabs Wiring ---
		qa('.sm-seg button').forEach((btn) => {
			btn.addEventListener('click', () => {
				const grp = btn.parentElement.dataset.grp;
				const val = btn.dataset.val;
				Array.from(btn.parentElement.children).forEach((b) => b.classList.toggle('active', b === btn));
				if (grp === 'viewMode') {
					state.viewMode = val;
					schedulePreview();
				} else if (grp === 'mouseMode') {
					state.mouseMode = val;
					stage.classList.toggle('mode-frame', val === 'frame');
				} else if (grp === 'backdrop') {
					state.backdrop = val;
					stage.classList.remove('bg-checker', 'bg-dark', 'bg-light');
					stage.classList.add(`bg-${val}`);
				} else if (grp === 'projection') {
					const preset = ConfigStore.getActivePreset();
					preset.projection = val;
					syncUIFromPreset();
					markSaved();
					schedulePreview();
				}
			});
		});

		q('.sm-btn-guides').addEventListener('click', (e) => {
			state.showGuides = !state.showGuides;
			guidesEl.classList.toggle('visible', state.showGuides);
			e.currentTarget.style.outline = state.showGuides ? '1px solid var(--color-accent)' : '';
		});
		q('.sm-btn-guides').style.outline = '1px solid var(--color-accent)';
		q('.sm-btn-refresh').addEventListener('click', renderPreviewNow);

		qa('.sm-tabs button').forEach((btn) => {
			btn.addEventListener('click', () => {
				const tab = btn.dataset.tab;
				state.activeTab = tab;
				qa('.sm-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
				qa('.sm-tab-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab));
			});
		});

		// --- Preset Bar Wiring ---
		q('.sm-preset-select').addEventListener('change', (e) => {
			ConfigStore.setActivePreset(e.target.value);
			syncUIFromPreset();
			updateSceneHelpers();
			schedulePreview();
		});

		q('.sm-p-new').addEventListener('click', () => {
			const base = deepClone(ConfigStore.getActivePreset());
			base.id = makeId('preset');
			base.name = `Спрайт ${ConfigStore.data.presets.length + 1}`;
			ConfigStore.data.presets.push(normalizePreset(base));
			ConfigStore.data.activePresetId = base.id;
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});

		q('.sm-p-dup').addEventListener('click', () => {
			const cur = ConfigStore.getActivePreset();
			const copy = deepClone(cur);
			copy.id = makeId('preset');
			copy.name = `${cur.name} (копия)`;
			ConfigStore.data.presets.push(normalizePreset(copy));
			ConfigStore.data.activePresetId = copy.id;
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});

		q('.sm-p-ren').addEventListener('click', () => {
			const cur = ConfigStore.getActivePreset();
			new Dialog({
				id: 'sprite_maker_rename',
				title: 'Переименовать пресет',
				width: 340,
				form: {
					name: { label: 'Название', type: 'text', value: cur.name },
				},
				onConfirm(res) {
					if (res.name && res.name.trim()) {
						cur.name = res.name.trim();
						markSaved();
						syncUIFromPreset();
					}
					this.close();
				},
			}).show();
		});

		q('.sm-p-del').addEventListener('click', () => {
			if (ConfigStore.data.presets.length <= 1) {
				Blockbench.showQuickMessage('Нельзя удалить последний пресет', 1800);
				return;
			}
			const cur = ConfigStore.getActivePreset();
			ConfigStore.data.presets = ConfigStore.data.presets.filter((p) => p.id !== cur.id);
			ConfigStore.data.activePresetId = ConfigStore.data.presets[0].id;
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});

		// --- Camera Tab Wiring ---
		q('.sm-cam-from-vp').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			if (syncFromViewport(preset)) {
				markSaved();
				syncUIFromPreset();
				schedulePreview();
			}
		});
		q('.sm-cam-to-vp').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			applyToViewport(preset);
		});
		q('.sm-cam-frame-all').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			frameModel(preset, false);
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});
		q('.sm-cam-frame-sel').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			frameModel(preset, true);
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});

		const ANGLE_MAP = {
			front: { yaw: 0, pitch: 0 },
			back: { yaw: 180, pitch: 0 },
			right: { yaw: 90, pitch: 0 },
			left: { yaw: -90, pitch: 0 },
			top: { yaw: 0, pitch: 89.9 },
			bottom: { yaw: 0, pitch: -89.9 },
			q34r: { yaw: 35, pitch: 15 },
			q34l: { yaw: -35, pitch: 15 },
			isor: { yaw: 45, pitch: 30 },
			isol: { yaw: -45, pitch: 30 },
		};
		qa('[data-angle]').forEach((btn) => {
			btn.addEventListener('click', () => {
				const a = ANGLE_MAP[btn.dataset.angle];
				if (!a) return;
				const preset = ConfigStore.getActivePreset();
				preset.yaw = a.yaw;
				preset.pitch = a.pitch;
				syncPositionFromOrbit(preset);
				markSaved();
				syncUIFromPreset();
				schedulePreview();
			});
		});

		qa('[data-yaw-step]').forEach((btn) => {
			btn.addEventListener('click', () => {
				const preset = ConfigStore.getActivePreset();
				preset.yaw = normalizeAngle(preset.yaw + Number(btn.dataset.yawStep));
				syncPositionFromOrbit(preset);
				markSaved();
				syncUIFromPreset();
				schedulePreview();
			});
		});
		q('[data-yaw-flip]').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			preset.yaw = normalizeAngle(preset.yaw + 180);
			syncPositionFromOrbit(preset);
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});

		function bindSliderPair(rangeSel, numSel, getter, setter) {
			const r = q(rangeSel);
			const n = q(numSel);
			const apply = (val) => {
				const preset = ConfigStore.getActivePreset();
				setter(preset, Number(val));
				r.value = getter(preset);
				n.value = getter(preset);
				markSaved();
				schedulePreview();
			};
			r.addEventListener('input', () => apply(r.value));
			n.addEventListener('change', () => apply(n.value));
		}

		bindSliderPair('.sm-in-ortho-r', '.sm-in-ortho', (p) => p.orthoHeight, (p, v) => {
			p.orthoHeight = roundTo(clamp(v, 1, 500), 2);
		});
		bindSliderPair('.sm-in-fov-r', '.sm-in-fov', (p) => p.fov, (p, v) => {
			p.fov = roundTo(clamp(v, 5, 140), 1);
		});
		bindSliderPair('.sm-in-yaw-r', '.sm-in-yaw', (p) => p.yaw, (p, v) => {
			p.yaw = normalizeAngle(v);
			syncPositionFromOrbit(p);
			q('.sm-pos-x').value = p.position[0];
			q('.sm-pos-y').value = p.position[1];
			q('.sm-pos-z').value = p.position[2];
		});
		bindSliderPair('.sm-in-pitch-r', '.sm-in-pitch', (p) => p.pitch, (p, v) => {
			p.pitch = roundTo(clamp(v, -89.9, 89.9), 2);
			syncPositionFromOrbit(p);
			q('.sm-pos-x').value = p.position[0];
			q('.sm-pos-y').value = p.position[1];
			q('.sm-pos-z').value = p.position[2];
		});
		bindSliderPair('.sm-in-dist-r', '.sm-in-dist', (p) => p.distance, (p, v) => {
			p.distance = roundTo(clamp(v, 0.5, 2000), 2);
			syncPositionFromOrbit(p);
			q('.sm-pos-x').value = p.position[0];
			q('.sm-pos-y').value = p.position[1];
			q('.sm-pos-z').value = p.position[2];
		});
		bindSliderPair('.sm-in-roll-r', '.sm-in-roll', (p) => p.roll, (p, v) => {
			p.roll = roundTo(clamp(v, -180, 180), 2);
		});

		['x', 'y', 'z'].forEach((axis, idx) => {
			q(`.sm-pos-${axis}`).addEventListener('change', (e) => {
				const preset = ConfigStore.getActivePreset();
				preset.position[idx] = roundTo(Number(e.target.value) || 0, 3);
				syncOrbitFromPosition(preset);
				markSaved();
				syncUIFromPreset();
				schedulePreview();
			});
			q(`.sm-tar-${axis}`).addEventListener('change', (e) => {
				const preset = ConfigStore.getActivePreset();
				preset.target[idx] = roundTo(Number(e.target.value) || 0, 3);
				syncPositionFromOrbit(preset);
				markSaved();
				syncUIFromPreset();
				schedulePreview();
			});
		});

		// --- Frame & Crop Tab Wiring ---
		function setOutputResolution(w, h) {
			const preset = ConfigStore.getActivePreset();
			preset.width = clampInt(w, 16, MAX_WEBGL_DIM);
			preset.height = clampInt(h, 16, MAX_WEBGL_DIM);
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		}

		q('.sm-in-w').addEventListener('change', (e) => {
			const preset = ConfigStore.getActivePreset();
			const newW = clampInt(e.target.value, 16, MAX_WEBGL_DIM);
			let newH = preset.height;
			if (preset.lockAspect && preset.width > 0) {
				newH = clampInt((newW * preset.height) / preset.width, 16, MAX_WEBGL_DIM);
			}
			setOutputResolution(newW, newH);
		});
		q('.sm-in-h').addEventListener('change', (e) => {
			const preset = ConfigStore.getActivePreset();
			const newH = clampInt(e.target.value, 16, MAX_WEBGL_DIM);
			let newW = preset.width;
			if (preset.lockAspect && preset.height > 0) {
				newW = clampInt((newH * preset.width) / preset.height, 16, MAX_WEBGL_DIM);
			}
			setOutputResolution(newW, newH);
		});
		q('.sm-in-lock-aspect').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().lockAspect = e.target.checked;
			markSaved();
		});
		qa('[data-size]').forEach((btn) => {
			btn.addEventListener('click', () => {
				const [w, h] = btn.dataset.size.split('x').map(Number);
				setOutputResolution(w, h);
			});
		});

		q('.sm-in-crop-enabled').addEventListener('change', (e) => {
			const preset = ConfigStore.getActivePreset();
			preset.cropEnabled = e.target.checked;
			markSaved();
			updateCropOverlayDOM();
			updateBadge();
			if (state.viewMode === 'final') schedulePreview();
		});

		function applyPixelCropValues(nx1, ny1, nx2, ny2) {
			const preset = ConfigStore.getActivePreset();
			const w = preset.width;
			const h = preset.height;
			let x1 = clampInt(nx1, 0, w - 1);
			let y1 = clampInt(ny1, 0, h - 1);
			let x2 = clampInt(nx2, x1 + 1, w);
			let y2 = clampInt(ny2, y1 + 1, h);
			preset.cropEnabled = true;
			preset.crop = normalizeCrop({ x1: x1 / w, y1: y1 / h, x2: x2 / w, y2: y2 / h });
			markSaved();
			syncUIFromPreset();
			if (state.viewMode === 'final') schedulePreview();
		}

		['x1', 'y1', 'x2', 'y2'].forEach((k) => {
			q(`.sm-crop-${k}`).addEventListener('change', () => {
				applyPixelCropValues(
					Number(q('.sm-crop-x1').value),
					Number(q('.sm-crop-y1').value),
					Number(q('.sm-crop-x2').value),
					Number(q('.sm-crop-y2').value)
				);
			});
		});
		q('.sm-crop-w').addEventListener('change', () => {
			const x1 = Number(q('.sm-crop-x1').value);
			const cw = Math.max(1, Number(q('.sm-crop-w').value));
			applyPixelCropValues(x1, Number(q('.sm-crop-y1').value), x1 + cw, Number(q('.sm-crop-y2').value));
		});
		q('.sm-crop-h').addEventListener('change', () => {
			const y1 = Number(q('.sm-crop-y1').value);
			const ch = Math.max(1, Number(q('.sm-crop-h').value));
			applyPixelCropValues(Number(q('.sm-crop-x1').value), y1, Number(q('.sm-crop-x2').value), y1 + ch);
		});

		q('.sm-crop-fit-model').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			const full = renderSprite(preset, { fullFrameForEditor: true });
			const bounds = detectContentBounds(full.canvas, preset.autoCropPadding || 8);
			if (!bounds) {
				Blockbench.showQuickMessage('На текущем кадре модель не обнаружена', 1800);
				return;
			}
			preset.cropEnabled = true;
			preset.crop = bounds.norm;
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});
		q('.sm-crop-center').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			const c = normalizeCrop(preset.crop);
			const cw = c.x2 - c.x1;
			const ch = c.y2 - c.y1;
			preset.cropEnabled = true;
			preset.crop = normalizeCrop({
				x1: (1 - cw) / 2,
				y1: (1 - ch) / 2,
				x2: (1 + cw) / 2,
				y2: (1 + ch) / 2,
			});
			markSaved();
			syncUIFromPreset();
			if (state.viewMode === 'final') schedulePreview();
		});
		q('.sm-crop-reset').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			preset.crop = { x1: 0, y1: 0, x2: 1, y2: 1 };
			markSaved();
			syncUIFromPreset();
			if (state.viewMode === 'final') schedulePreview();
		});

		q('.sm-in-crop-mode').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().cropOutputMode = e.target.value;
			markSaved();
			updateBadge();
			if (state.viewMode === 'final') schedulePreview();
		});
		q('.sm-in-autocrop').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().autoCrop = e.target.checked;
			markSaved();
			if (state.viewMode === 'final') schedulePreview();
		});
		q('.sm-in-autocrop-pad').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().autoCropPadding = clampInt(e.target.value, 0, 256);
			markSaved();
			if (state.viewMode === 'final') schedulePreview();
		});

		// --- Render & Lighting Tab Wiring ---
		q('.sm-in-shading').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().shading = e.target.checked;
			markSaved();
			updateBadge();
			schedulePreview();
		});
		bindSliderPair('.sm-in-bright-r', '.sm-in-bright', (p) => p.brightness, (p, v) => {
			p.brightness = clampInt(v, 0, 100);
		});
		q('.sm-in-light-side').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().lightSide = clampInt(e.target.value, 0, 5);
			markSaved();
			schedulePreview();
		});
		q('.sm-in-light-color').addEventListener('input', (e) => {
			ConfigStore.getActivePreset().lightColor = sanitizeHexColor(e.target.value);
			markSaved();
			schedulePreview();
		});
		q('.sm-light-reset').addEventListener('click', () => {
			const preset = ConfigStore.getActivePreset();
			preset.shading = true;
			preset.brightness = 50;
			preset.lightSide = 0;
			preset.lightColor = '#ffffff';
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		});
		q('.sm-in-aa').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().antiAliasing = e.target.value;
			markSaved();
			schedulePreview();
		});
		q('.sm-in-pixelate').addEventListener('change', (e) => {
			ConfigStore.getActivePreset().pixelate = clampInt(e.target.value, 1, 8);
			markSaved();
			schedulePreview();
		});

		// --- Config & Export Tab Wiring ---
		q('.sm-exp-pick-folder').addEventListener('click', () => {
			if (typeof Filesystem !== 'undefined' && typeof Filesystem.pickDirectory === 'function') {
				const dir = Filesystem.pickDirectory({ title: 'Папка для сохранения спрайтов' });
				if (dir) {
					ConfigStore.data.autoSaveFolder = dir;
					markSaved();
					syncUIFromPreset();
				}
			} else {
				Blockbench.showQuickMessage('Выбор папки доступен только в Desktop-версии Blockbench', 2200);
			}
		});
		q('.sm-exp-clear-folder').addEventListener('click', () => {
			ConfigStore.data.autoSaveFolder = '';
			markSaved();
			syncUIFromPreset();
		});
		q('.sm-in-pattern').addEventListener('input', (e) => {
			ConfigStore.data.fileNamePattern = e.target.value || '{project}_{preset}_{index}';
			markSaved();
			q('.sm-name-preview').textContent = `Пример: ${buildFileName(ConfigStore.getActivePreset(), false)}.png`;
		});
		q('.sm-exp-reset-idx').addEventListener('click', () => {
			ConfigStore.data.quickSaveCounter = 1;
			markSaved();
			syncUIFromPreset();
		});
		q('.sm-exp-batch').addEventListener('click', () => {
			batchCaptureAllPresets();
		});
		q('.sm-cfg-export').addEventListener('click', () => ConfigStore.exportJson(false));
		q('.sm-cfg-export-one').addEventListener('click', () => ConfigStore.exportJson(true));
		q('.sm-cfg-import').addEventListener('click', () => {
			ConfigStore.importJson(() => {
				syncUIFromPreset();
				updateSceneHelpers();
				schedulePreview();
			});
		});
		q('.sm-cfg-reset').addEventListener('click', () => {
			ConfigStore.resetDefaults();
			syncUIFromPreset();
			updateSceneHelpers();
			schedulePreview();
			Blockbench.showQuickMessage('Пресеты сброшены к стандартным', 1800);
		});

		// --- Bottom Export & Helper Toggles ---
		q('.sm-act-save').addEventListener('click', () => saveSpriteDialog(ConfigStore.getActivePreset()));
		q('.sm-act-quick').addEventListener('click', () => quickCaptureToFolder(ConfigStore.getActivePreset()));
		q('.sm-act-copy').addEventListener('click', () => copySpriteToClipboard(ConfigStore.getActivePreset()));
		q('.sm-act-tex').addEventListener('click', () => openSpriteAsTexture(ConfigStore.getActivePreset()));

		q('.sm-chk-overlay').addEventListener('change', (e) => {
			ConfigStore.data.showViewportOverlay = e.target.checked;
			markSaved();
		});
		q('.sm-chk-gizmo').addEventListener('change', (e) => {
			ConfigStore.data.showCameraGizmo = e.target.checked;
			markSaved();
		});

		// --- Interactive Mouse Orbit / Pan / Zoom & Crop Frame Dragging ---
		stage.addEventListener('contextmenu', (e) => e.preventDefault());

		stage.addEventListener('pointerdown', (e) => {
			const preset = ConfigStore.getActivePreset();
			const handleNode = e.target.closest('.sm-crop-handle');
			const boxNode = e.target.closest('.sm-crop-box');

			if (state.viewMode === 'frame' && preset.cropEnabled && (handleNode || (boxNode && (state.mouseMode === 'frame' || e.button === 0))) && e.button === 0 && !e.altKey && !e.shiftKey) {
				// If mouseMode is 'camera' and user clicked interior (not handle), orbit camera instead of moving crop
				if (!handleNode && state.mouseMode === 'camera') {
					// Fall through to camera orbit
				} else {
					e.preventDefault();
					const rect = stageInner.getBoundingClientRect();
					state.drag = {
						type: handleNode ? 'crop-handle' : 'crop-move',
						handle: handleNode ? handleNode.dataset.h : null,
						startX: e.clientX,
						startY: e.clientY,
						rectW: Math.max(1, rect.width),
						rectH: Math.max(1, rect.height),
						startCrop: deepClone(normalizeCrop(preset.crop)),
					};
					stage.setPointerCapture(e.pointerId);
					return;
				}
			}

			if (state.viewMode === 'frame' && state.mouseMode === 'frame' && e.button === 0 && !e.altKey) {
				// Draw new crop box by dragging anywhere on the frame
				e.preventDefault();
				const rect = stageInner.getBoundingClientRect();
				const sx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
				const sy = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
				preset.cropEnabled = true;
				q('.sm-in-crop-enabled').checked = true;
				state.drag = {
					type: 'crop-draw',
					startNormX: sx,
					startNormY: sy,
					rectLeft: rect.left,
					rectTop: rect.top,
					rectW: Math.max(1, rect.width),
					rectH: Math.max(1, rect.height),
				};
				stage.setPointerCapture(e.pointerId);
				return;
			}

			// Camera orbit or pan
			e.preventDefault();
			const isPan = e.shiftKey || e.button === 2 || e.button === 1;
			state.drag = {
				type: isPan ? 'cam-pan' : 'cam-orbit',
				startX: e.clientX,
				startY: e.clientY,
				startYaw: preset.yaw,
				startPitch: preset.pitch,
				startTarget: deepClone(preset.target),
			};
			stage.style.cursor = 'grabbing';
			stage.setPointerCapture(e.pointerId);
		});

		stage.addEventListener('pointermove', (e) => {
			if (!state.drag) return;
			const preset = ConfigStore.getActivePreset();
			const d = state.drag;

			if (d.type === 'crop-move') {
				const dx = (e.clientX - d.startX) / d.rectW;
				const dy = (e.clientY - d.startY) / d.rectH;
				const cw = d.startCrop.x2 - d.startCrop.x1;
				const ch = d.startCrop.y2 - d.startCrop.y1;
				const x1 = clamp(d.startCrop.x1 + dx, 0, 1 - cw);
				const y1 = clamp(d.startCrop.y1 + dy, 0, 1 - ch);
				preset.crop = normalizeCrop({ x1, y1, x2: x1 + cw, y2: y1 + ch });
				syncCropFieldsToPreset(preset);
				updateCropOverlayDOM();
				updateBadge();
			} else if (d.type === 'crop-handle') {
				const dx = (e.clientX - d.startX) / d.rectW;
				const dy = (e.clientY - d.startY) / d.rectH;
				let { x1, y1, x2, y2 } = d.startCrop;
				const minSpan = 0.02;
				if (d.handle.includes('w')) x1 = clamp(x1 + dx, 0, x2 - minSpan);
				if (d.handle.includes('e')) x2 = clamp(x2 + dx, x1 + minSpan, 1);
				if (d.handle.includes('n')) y1 = clamp(y1 + dy, 0, y2 - minSpan);
				if (d.handle.includes('s')) y2 = clamp(y2 + dy, y1 + minSpan, 1);
				preset.crop = normalizeCrop({ x1, y1, x2, y2 });
				syncCropFieldsToPreset(preset);
				updateCropOverlayDOM();
				updateBadge();
			} else if (d.type === 'crop-draw') {
				const cx = clamp((e.clientX - d.rectLeft) / d.rectW, 0, 1);
				const cy = clamp((e.clientY - d.rectTop) / d.rectH, 0, 1);
				preset.crop = normalizeCrop({
					x1: Math.min(d.startNormX, cx),
					y1: Math.min(d.startNormY, cy),
					x2: Math.max(d.startNormX, cx),
					y2: Math.max(d.startNormY, cy),
				});
				syncCropFieldsToPreset(preset);
				updateCropOverlayDOM();
				updateBadge();
			} else if (d.type === 'cam-orbit') {
				const dx = e.clientX - d.startX;
				const dy = e.clientY - d.startY;
				preset.yaw = normalizeAngle(d.startYaw - dx * 0.45);
				preset.pitch = roundTo(clamp(d.startPitch + dy * 0.45, -89.9, 89.9), 2);
				syncPositionFromOrbit(preset);
				syncUIFromPreset();
				schedulePreview();
			} else if (d.type === 'cam-pan') {
				const dx = e.clientX - d.startX;
				const dy = e.clientY - d.startY;
				const cam = createCameraForPreset(preset, preset.width, preset.height);
				const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
				const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
				const worldSpan = preset.projection === 'orthographic'
					? preset.orthoHeight
					: 2 * preset.distance * Math.tan((preset.fov * Math.PI) / 360);
				const scale = worldSpan / Math.max(100, stageInner.clientHeight || 350);

				preset.target = [
					roundTo(d.startTarget[0] - right.x * dx * scale + up.x * dy * scale, 2),
					roundTo(d.startTarget[1] - right.y * dx * scale + up.y * dy * scale, 2),
					roundTo(d.startTarget[2] - right.z * dx * scale + up.z * dy * scale, 2),
				];
				syncPositionFromOrbit(preset);
				syncUIFromPreset();
				schedulePreview();
			}
		});

		const endDrag = (e) => {
			if (!state.drag) return;
			const wasCrop = state.drag.type.startsWith('crop-');
			state.drag = null;
			stage.style.cursor = '';
			try {
				stage.releasePointerCapture(e.pointerId);
			} catch (_) {}
			markSaved();
			if (wasCrop && state.viewMode === 'final') {
				schedulePreview();
			}
		};
		stage.addEventListener('pointerup', endDrag);
		stage.addEventListener('pointercancel', endDrag);

		stage.addEventListener('wheel', (e) => {
			e.preventDefault();
			const preset = ConfigStore.getActivePreset();
			const factor = e.deltaY > 0 ? 1.08 : 0.92;
			if (preset.projection === 'orthographic') {
				preset.orthoHeight = roundTo(clamp(preset.orthoHeight * factor, 1, 500), 2);
			} else {
				preset.distance = roundTo(clamp(preset.distance * factor, 1, 2000), 2);
				syncPositionFromOrbit(preset);
			}
			markSaved();
			syncUIFromPreset();
			schedulePreview();
		}, { passive: false });

		studioWindowResizeHandler = () => {
			if (studioDialog) fitStageImageBox();
		};
		window.addEventListener('resize', studioWindowResizeHandler);

		studioCssRef = Blockbench.addCSS(STUDIO_CSS);

		studioDialog = new Dialog({
			id: 'sprite_maker_studio',
			title: 'Sprite Maker — Студия спрайтов',
			width: 1000,
			draggable: true,
			resizable: true,
			cancel_on_click_outside: false,
			singleButton: true,
			buttons: ['Закрыть'],
			lines: [root],
			onOpen() {
				syncUIFromPreset();
				updateSceneHelpers();
				setTimeout(renderPreviewNow, 30);
			},
			onResize() {
				fitStageImageBox();
			},
			onClose() {
				ConfigStore.save();
			},
		});

		studioDialog.show();
	}

	// =========================================================================
	// Plugin Lifecycle & Blockbench Registration
	// =========================================================================

	let openAction = null;
	let quickAction = null;
	let overlayAction = null;
	let cameraUpdateListener = null;
	let globalResizeHandler = null;

	Plugin.register(PLUGIN_ID, {
		title: 'Sprite Maker',
		author: 'SpriteMaker',
		icon: 'crop_free',
		description: 'Точная камера, настраиваемая рамка фото и сохраняемый конфиг для создания 3D-спрайтов (PNG с шейдингом, без фона и сетки).',
		version: '1.0.0',
		variant: 'both',
		min_version: '5.0.0',
		onload() {
			ConfigStore.load();

			openAction = new Action('sprite_maker_open', {
				name: 'Sprite Maker — Студия спрайтов',
				description: 'Открыть студию создания спрайтов с настройкой камеры, рамки и конфигом',
				icon: 'crop_free',
				category: 'view',
				condition: () => typeof Project !== 'undefined' && !!Project && (typeof Format === 'undefined' || !Format.image_editor),
				keybind: new Keybind({ key: 'p', ctrl: true, alt: true }),
				click() {
					openStudioDialog();
				},
			});

			quickAction = new Action('sprite_maker_quick_capture', {
				name: 'Sprite Maker: Быстрый снимок',
				description: 'Сделать чистый PNG-спрайт по активному пресету конфига',
				icon: 'photo_camera',
				category: 'view',
				condition: () => typeof Project !== 'undefined' && !!Project && (typeof Format === 'undefined' || !Format.image_editor),
				keybind: new Keybind({ key: 'p', shift: true, alt: true }),
				click() {
					quickCaptureToFolder(ConfigStore.getActivePreset());
				},
			});

			overlayAction = new Action('sprite_maker_toggle_overlay', {
				name: 'Sprite Maker: Рамка во вьюпорте',
				description: 'Показать или скрыть рамку кадра Sprite Maker в 3D-вьюпорте',
				icon: 'aspect_ratio',
				category: 'view',
				condition: () => typeof Project !== 'undefined' && !!Project && (typeof Format === 'undefined' || !Format.image_editor),
				click() {
					ConfigStore.data.showViewportOverlay = !ConfigStore.data.showViewportOverlay;
					ConfigStore.save();
					ViewportOverlay.update();
					Blockbench.showQuickMessage(
						ConfigStore.data.showViewportOverlay ? 'Рамка Sprite Maker включена' : 'Рамка Sprite Maker скрыта',
						1600
					);
				},
			});

			MenuBar.addAction(openAction, 'view');
			MenuBar.addAction(quickAction, 'view');
			MenuBar.addAction(overlayAction, 'view');

			if (typeof Blockbench.on === 'function') {
				cameraUpdateListener = Blockbench.on('update_camera_position', () => {
					if (ConfigStore.data && ConfigStore.data.showViewportOverlay) {
						ViewportOverlay.update();
					}
				});
			}
			globalResizeHandler = () => {
				if (ConfigStore.data && ConfigStore.data.showViewportOverlay) {
					ViewportOverlay.update();
				}
			};
			window.addEventListener('resize', globalResizeHandler);
			updateSceneHelpers();
		},
		onunload() {
			if (openAction) openAction.delete();
			if (quickAction) quickAction.delete();
			if (overlayAction) overlayAction.delete();
			openAction = null;
			quickAction = null;
			overlayAction = null;

			if (cameraUpdateListener && typeof Blockbench.removeListener === 'function') {
				Blockbench.removeListener('update_camera_position', cameraUpdateListener);
			}
			cameraUpdateListener = null;

			if (globalResizeHandler) {
				window.removeEventListener('resize', globalResizeHandler);
				globalResizeHandler = null;
			}
			if (studioWindowResizeHandler) {
				window.removeEventListener('resize', studioWindowResizeHandler);
				studioWindowResizeHandler = null;
			}

			ViewportOverlay.remove();
			CameraGizmo.remove();

			if (studioDialog) {
				try {
					studioDialog.close();
				} catch (_) {}
				if (typeof studioDialog.delete === 'function') {
					try {
						studioDialog.delete();
					} catch (_) {}
				}
				studioDialog = null;
			}

			if (studioCssRef && typeof studioCssRef.delete === 'function') {
				studioCssRef.delete();
			}
			studioCssRef = null;
		},
	});
})();
