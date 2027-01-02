import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {afterEach, describe, it} from 'node:test';
import {
  getPreloadedImage,
  getPreloaderCacheSnapshotForTests,
  invalidatePreloadedImage,
  isCrossOriginUrl,
  isValidLoadedImage,
  preloadPriorityImage,
  resetPreloaderImageCachesForTests,
} from './assetPreloader';
import {
  canvasToSafeDataUrl,
  countOpaquePixels,
  LruCache,
  MAX_SPRITE_CACHE_ENTRIES,
  MIN_VALID_OPAQUE_PIXELS,
  releaseCanvas,
  resetSpriteCachesForTests,
} from './garmentExtractor';
import {
  needsBaseKittenCanvasProcessing,
  resolveKittenBodyDisplaySrc,
} from '../components/KittenCharacter';

interface FakeImageOptions {
  naturalWidth: number;
  naturalHeight: number;
  complete?: boolean;
  failOnError?: boolean;
  decodeError?: Error | null;
}

function installFakeImage(factory: (src: string) => FakeImageOptions): {
  created: Array<{src: string; crossOrigin: string | null}>;
  restore: () => void;
} {
  const created: Array<{src: string; crossOrigin: string | null}> = [];
  const prevImage = (globalThis as Record<string, unknown>).Image;
  const prevWindow = (globalThis as Record<string, unknown>).window;

  if (!prevWindow) {
    (globalThis as Record<string, unknown>).window = {
      location: {origin: 'https://murrgrad.vercel.app'},
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    };
  }

  class FakeImage {
    crossOrigin: string | null = null;
    decoding = 'auto';
    complete = false;
    naturalWidth = 0;
    naturalHeight = 0;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private _src = '';
    private _opts: FakeImageOptions = {naturalWidth: 0, naturalHeight: 0};

    decode(): Promise<void> {
      if (this._opts.decodeError) {
        return Promise.reject(this._opts.decodeError);
      }
      return Promise.resolve();
    }

    get src(): string {
      return this._src;
    }

    set src(value: string) {
      this._src = value;
      this._opts = factory(value);
      created.push({src: value, crossOrigin: this.crossOrigin});
      queueMicrotask(() => {
        this.complete = this._opts.complete ?? true;
        this.naturalWidth = this._opts.naturalWidth;
        this.naturalHeight = this._opts.naturalHeight;
        if (this._opts.failOnError) {
          this.onerror?.();
        } else {
          this.onload?.();
        }
      });
    }
  }

  (globalThis as Record<string, unknown>).Image = FakeImage;

  return {
    created,
    restore: () => {
      if (prevImage === undefined) {
        delete (globalThis as Record<string, unknown>).Image;
      } else {
        (globalThis as Record<string, unknown>).Image = prevImage;
      }
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    },
  };
}

describe('iOS / Vercel PWA v1.0B resilience & asset pipeline', () => {
  afterEach(() => {
    resetPreloaderImageCachesForTests();
    resetSpriteCachesForTests();
  });

  it('1) refuses to cache broken HTMLImageElement (naturalWidth === 0) and cleans inFlightImageCache', async () => {
    const mock = installFakeImage(() => ({
      naturalWidth: 0,
      naturalHeight: 0,
      complete: true,
    }));
    try {
      const url = '/assets/kitten-ginger-broken.webp';
      const result = await preloadPriorityImage(url);
      assert.equal(result, null, 'Broken 0x0 image must resolve to null');
      assert.equal(getPreloadedImage(url), null, 'Broken image must never be returned from cache');

      const snap = getPreloaderCacheSnapshotForTests();
      assert.deepEqual(snap.decodedKeys, [], 'decodedImageCache must stay empty for broken images');
      assert.deepEqual(snap.inFlightKeys, [], 'inFlightImageCache must clean up after broken image');
    } finally {
      mock.restore();
    }
  });

  it('2) evicts previously cached image if iOS Safari purges bitmap in background (naturalWidth drops to 0)', async () => {
    const mock = installFakeImage(() => ({
      naturalWidth: 512,
      naturalHeight: 512,
      complete: true,
    }));
    try {
      const url = '/assets/kitten-ginger.webp';
      const img = await preloadPriorityImage(url);
      assert.ok(img && isValidLoadedImage(img));
      assert.equal(getPreloadedImage(url), img);

      // Simulate iOS background memory purge
      (img as unknown as {naturalWidth: number}).naturalWidth = 0;
      assert.equal(getPreloadedImage(url), null, 'Purged image must be evicted immediately');
      assert.deepEqual(getPreloaderCacheSnapshotForTests().decodedKeys, []);
    } finally {
      mock.restore();
    }
  });

  it('3) handles iOS img.decode() EncodingError gracefully without dropping valid loaded .webp', async () => {
    const mock = installFakeImage(() => ({
      naturalWidth: 512,
      naturalHeight: 512,
      complete: true,
      decodeError: new Error('EncodingError: cannot decode on iOS'),
    }));
    try {
      const url = '/assets/kitten-white.webp';
      const img = await preloadPriorityImage(url);
      assert.ok(img, 'Valid image must still resolve when img.decode() throws EncodingError');
      assert.equal(img.naturalWidth, 512);
      assert.equal(getPreloadedImage(url), img);
      invalidatePreloadedImage(url);
      assert.equal(getPreloadedImage(url), null);
    } finally {
      mock.restore();
    }
  });

  it('4) never sets crossOrigin="anonymous" for same-origin .webp assets (prevents SW double fetch)', async () => {
    const mock = installFakeImage(() => ({
      naturalWidth: 512,
      naturalHeight: 512,
      complete: true,
    }));
    try {
      await preloadPriorityImage('/assets/kitten-ginger-abc123.webp');
      await preloadPriorityImage('https://murrgrad.vercel.app/assets/cat-turn-45.webp');
      await preloadPriorityImage('https://cdn.external.example/sprite.webp');

      assert.equal(isCrossOriginUrl('/assets/kitten-ginger-abc123.webp'), false);
      assert.equal(isCrossOriginUrl('data:image/png;base64,AAA'), false);
      assert.equal(isCrossOriginUrl('https://cdn.external.example/sprite.webp'), true);

      assert.equal(mock.created[0].crossOrigin, null, 'Same-origin relative .webp must not set crossOrigin');
      assert.equal(mock.created[1].crossOrigin, null, 'Same-origin absolute .webp must not set crossOrigin');
      assert.equal(mock.created[2].crossOrigin, 'anonymous', 'Explicit cross-origin URL should set crossOrigin');
    } finally {
      mock.restore();
    }
  });

  it('5) refuses to cache empty/transparent canvas (opaqueCount === 0 or <= 100) and releases canvas GPU memory', () => {
    const emptyRgba = new Uint8ClampedArray(64 * 64 * 4);
    assert.equal(countOpaquePixels(emptyRgba), 0);

    const fakeCanvas = {
      width: 512,
      height: 512,
      toDataURL: () => `data:image/png;base64,${'A'.repeat(120)}`,
    } as unknown as HTMLCanvasElement;

    assert.throws(
      () => canvasToSafeDataUrl(fakeCanvas, emptyRgba, MIN_VALID_OPAQUE_PIXELS),
      /empty or transparent canvas/i,
      'Must refuse to serialize/cache 0-opaque-pixel canvas',
    );

    const sparseRgba = new Uint8ClampedArray(64 * 64 * 4);
    for (let i = 0; i < 80; i++) {
      sparseRgba[i * 4 + 3] = 255;
    }
    assert.throws(
      () => canvasToSafeDataUrl(fakeCanvas, sparseRgba, MIN_VALID_OPAQUE_PIXELS),
      /empty or transparent canvas/i,
      'Must refuse canvases with <= 100 opaque pixels',
    );

    const validRgba = new Uint8ClampedArray(64 * 64 * 4);
    for (let i = 0; i < 250; i++) {
      validRgba[i * 4 + 3] = 255;
    }
    const url = canvasToSafeDataUrl(fakeCanvas, validRgba, MIN_VALID_OPAQUE_PIXELS);
    assert.ok(url.startsWith('data:image/png;base64,'), 'Must serialize to stable data:image/png (not blob:)');

    releaseCanvas(fakeCanvas);
    assert.equal(fakeCanvas.width, 0, 'releaseCanvas must zero width to free iOS WebKit GPU buffer');
    assert.equal(fakeCanvas.height, 0, 'releaseCanvas must zero height to free iOS WebKit GPU buffer');
  });

  it('6) enforces bounded LRU sprite cache (<= 30 entries) with recency refresh', () => {
    const lru = new LruCache<string, string>(MAX_SPRITE_CACHE_ENTRIES);
    assert.equal(MAX_SPRITE_CACHE_ENTRIES, 30);

    for (let i = 0; i < 35; i++) {
      lru.set(`k${i}`, `data:image/png;base64,${i}`);
    }
    assert.equal(lru.size, 30, 'LRU cache must never exceed 30 entries');
    assert.equal(lru.get('k0'), undefined, 'Oldest keys must be evicted');
    assert.ok(lru.get('k34'), 'Newest key must remain cached');
  });

  it('7) KittenCharacter uses direct static Vite import for standard presets + purple eyes and guarantees static fallback on composite delay or error', () => {
    const staticGinger = '/assets/kitten-ginger.webp';
    const emergencyGinger = '/assets/kitten-ginger.webp';

    // Standard preset + default purple eyes -> NO canvas processing needed!
    assert.equal(
      needsBaseKittenCanvasProcessing({
        isBasePs2Kitten: true,
        isCurledSleeping: false,
        customFurColor: null,
        leftEyeId: 'purple',
        rightEyeId: 'purple',
        isFlippedBack: false,
      }),
      false,
    );

    // Custom fur or non-purple eye -> canvas processing enabled
    assert.equal(
      needsBaseKittenCanvasProcessing({
        isBasePs2Kitten: true,
        isCurledSleeping: false,
        customFurColor: '#ffb3d9',
        leftEyeId: 'purple',
        rightEyeId: 'purple',
        isFlippedBack: false,
      }),
      true,
    );
    assert.equal(
      needsBaseKittenCanvasProcessing({
        isBasePs2Kitten: true,
        isCurledSleeping: false,
        customFurColor: null,
        leftEyeId: 'emerald',
        rightEyeId: 'purple',
        isFlippedBack: false,
      }),
      true,
    );

    // Composite still loading (null) -> immediate static kitten fallback, NEVER empty!
    const whileLoading = resolveKittenBodyDisplaySrc({
      useSingleCanvasComposite: true,
      compositedBodyUrl: null,
      preparedBaseUrl: null,
      rawBaseSpriteSrc: staticGinger,
      lastValidBodySrc: null,
      failedUrls: new Set(),
      emergencyFallbackSrc: emergencyGinger,
    });
    assert.equal(whileLoading.bodySrc, staticGinger);
    assert.equal(whileLoading.usingComposite, false);

    // Composite failed on iOS -> immediate fallback to static kitten-ginger.webp
    const brokenComposite = 'data:image/png;base64,BROKEN';
    const onCompositeFailure = resolveKittenBodyDisplaySrc({
      useSingleCanvasComposite: true,
      compositedBodyUrl: brokenComposite,
      preparedBaseUrl: null,
      rawBaseSpriteSrc: staticGinger,
      lastValidBodySrc: staticGinger,
      failedUrls: new Set([brokenComposite]),
      emergencyFallbackSrc: emergencyGinger,
    });
    assert.equal(onCompositeFailure.bodySrc, staticGinger);
    assert.equal(onCompositeFailure.usingComposite, false);

    // Even if preparedBaseUrl also failed -> still returns static kitten-ginger.webp!
    const brokenPrepared = 'data:image/png;base64,BROKEN_BASE';
    const onBothFailed = resolveKittenBodyDisplaySrc({
      useSingleCanvasComposite: true,
      compositedBodyUrl: brokenComposite,
      preparedBaseUrl: brokenPrepared,
      rawBaseSpriteSrc: staticGinger,
      lastValidBodySrc: null,
      failedUrls: new Set([brokenComposite, brokenPrepared]),
      emergencyFallbackSrc: emergencyGinger,
    });
    assert.equal(onBothFailed.bodySrc, staticGinger);
    assert.equal(onBothFailed.baseOverlaySrc, staticGinger);
    assert.equal(onBothFailed.usingComposite, false);
  });

  it('8) source invariants: zero blob:/revokeObjectURL in garmentExtractor, v1.0B version label, clean vite.config.ts', () => {
    const root = process.cwd();
    const garmentSrc = fs.readFileSync(path.join(root, 'src/utils/garmentExtractor.ts'), 'utf8');
    const bootSrc = fs.readFileSync(path.join(root, 'src/components/PS1BootScreen.tsx'), 'utf8');
    const viteCfg = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');

    assert.equal(garmentSrc.includes('createObjectURL'), false, 'garmentExtractor must not create blob: URLs');
    assert.equal(garmentSrc.includes('revokeObjectURL'), false, 'garmentExtractor must not revoke cached URLs');
    assert.ok(bootSrc.includes('v1.0.1 · Для Мариночки 💜'), 'Boot screen must show v1.0.1 · Для Мариночки 💜');
    assert.equal(viteCfg.includes('__dirname'), false, 'vite.config.ts must use import.meta.dirname instead of __dirname');
    assert.ok(viteCfg.includes('skipWaiting: true'), 'Workbox must enable skipWaiting');
    assert.ok(viteCfg.includes('clientsClaim: true'), 'Workbox must enable clientsClaim');
    assert.ok(viteCfg.includes('cleanupOutdatedCaches: true'), 'Workbox must enable cleanupOutdatedCaches');
  });
});
