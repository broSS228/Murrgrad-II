import {ASSETS, hasCustomAssetSync} from '../config/assets';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private lastPurrAt = 0;
  private unlocked = false;
  private unlockBound = false;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /**
   * Разблокирует Web Audio API на iOS Safari по первому жесту пользователя (тап/клик/клавиша).
   */
  public unlockAudio(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (!this.unlocked) {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        this.unlocked = true;
      }
    } catch {
      // Игнорируем строгие политики автовоспроизведения без ошибок в консоль
    }
  }

  /**
   * Вешает одноразовые слушатели жеста для мгновенной разблокировки звука в iOS Safari.
   */
  public initUnlockListeners(): () => void {
    if (typeof window === 'undefined' || this.unlockBound) {
      return () => {};
    }
    this.unlockBound = true;
    const handleGesture = () => {
      this.unlockAudio();
      if (this.ctx && this.ctx.state === 'running') {
        cleanup();
      }
    };
    const cleanup = () => {
      window.removeEventListener('pointerdown', handleGesture, true);
      window.removeEventListener('touchstart', handleGesture, true);
      window.removeEventListener('keydown', handleGesture, true);
      this.unlockBound = false;
    };
    window.addEventListener('pointerdown', handleGesture, {capture: true, passive: true});
    window.addEventListener('touchstart', handleGesture, {capture: true, passive: true});
    window.addEventListener('keydown', handleGesture, {capture: true});
    return cleanup;
  }

  private withContext(fn: (ctx: AudioContext) => void): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      fn(ctx);
    } catch {
      // Никогда не роняем UI из-за Web Audio ограничений браузера
    }
  }

  private tryPlayCustomFile(src: string, volume = 0.6): boolean {
    if (!hasCustomAssetSync(src)) return false;
    try {
      const audio = new Audio(src);
      audio.volume = volume;
      void audio.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Мягкий уютный синтезированный звук мурчания через Web Audio API (или custom /audio/purr.mp3).
   */
  public playPurr(enabled: boolean): void {
    if (!enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastPurrAt < 260) return;
    this.lastPurrAt = nowMs;

    if (this.tryPlayCustomFile(ASSETS.audio.sfx.purr, 0.65)) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const duration = 0.52;

      const carrier = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const masterGain = ctx.createGain();

      carrier.type = 'triangle';
      carrier.frequency.setValueAtTime(58 + Math.random() * 6, now);
      carrier.frequency.linearRampToValueAtTime(52, now + duration);

      sub.type = 'sine';
      sub.frequency.setValueAtTime(116, now);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(25, now);
      lfoGain.gain.setValueAtTime(0.055, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      filter.Q.setValueAtTime(1.8, now);

      masterGain.gain.setValueAtTime(0.001, now);
      masterGain.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
      masterGain.gain.exponentialRampToValueAtTime(0.08, now + duration * 0.65);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      lfo.connect(lfoGain);
      lfoGain.connect(masterGain.gain);
      carrier.connect(filter);
      sub.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      carrier.start(now);
      sub.start(now);
      lfo.start(now);
      carrier.stop(now + duration + 0.02);
      sub.stop(now + duration + 0.02);
      lfo.stop(now + duration + 0.02);
    });
  }

  /**
   * Радостное милое тявканье маленькой собачки на кровати.
   */
  public playBark(enabled: boolean): void {
    if (!enabled) return;
    if (this.tryPlayCustomFile(ASSETS.audio.sfx.bark, 0.65)) return;

    this.withContext((ctx) => {
      const playYip = (offset: number, startFreq: number, peakFreq: number) => {
        const now = ctx.currentTime + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.045);
        osc.frequency.exponentialRampToValueAtTime(startFreq * 0.72, now + 0.13);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(750, now);
        filter.Q.setValueAtTime(1.5, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.16);
      };

      playYip(0, 390, 690);
      playYip(0.16, 430, 760);
    });
  }

  /**
   * Смешной мягкий звук чавканья при кормлении.
   */
  public playChomp(enabled: boolean): void {
    if (!enabled) return;
    if (this.tryPlayCustomFile(ASSETS.audio.sfx.chomp, 0.65)) return;

    this.withContext((ctx) => {
      [0, 0.14, 0.28].forEach((offset, idx) => {
        const now = ctx.currentTime + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260 + idx * 45, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.09);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      });
    });
  }

  /**
   * Звонкий уютный дзынь монетки (+1 Мурр-коин).
   */
  public playCoin(enabled: boolean): void {
    if (!enabled) return;
    if (this.tryPlayCustomFile(ASSETS.audio.sfx.coin, 0.55)) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const notes = [880, 1318.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);
        gain.gain.setValueAtTime(0.001, now + i * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.065 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.22);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.24);
      });
    });
  }

  /**
   * Весёлый звук турбо-энергетика.
   */
  public playHyper(enabled: boolean): void {
    if (!enabled) return;
    if (this.tryPlayCustomFile(ASSETS.audio.sfx.hyper, 0.6)) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      [523, 659, 784, 1046].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.001, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.055 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.2);
      });
    });
  }

  /**
   * Тёплый аккорд для «Соскучилась 💜».
   */
  public playHeart(enabled: boolean): void {
    if (!enabled) return;
    if (this.tryPlayCustomFile(ASSETS.audio.sfx.heart, 0.55)) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        gain.gain.setValueAtTime(0.001, now + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.065, now + i * 0.05 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.48);
      });
    });
  }

  /**
   * Короткий звонкий звук ловли пельмешки / кристалла в «Пельменном дожде».
   */
  public playCatch(enabled: boolean, combo = 1, isRare = false): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const base = isRare ? 740 : 540 + Math.min(combo, 10) * 28;
      const notes = isRare ? [base, base * 1.25, base * 1.5] : [base, base * 1.26];

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isRare ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.045);
        gain.gain.setValueAtTime(0.001, now + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.085, now + i * 0.045 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.16);
      });
    });
  }

  /**
   * Неприятный мягкий «бдыщ» при поимке будильника / злого носка.
   */
  public playHit(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.22);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  /**
   * Чёткий тик прокрутки рулетки кейса (в стиле CS).
   */
  public playTick(enabled: boolean, pitchOffset = 0): void {
    if (!enabled) return;
    if (this.tryPlayCustomFile(ASSETS.audio.sfx.tick, 0.35)) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920 + pitchOffset, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.032);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    });
  }

  /**
   * Фанфара открытия кейса (масштабируется под все уровни редкости, включая Мифик и ивенты).
   */
  public playWinFanfare(
    enabled: boolean,
    rarity:
      | 'common'
      | 'uncommon'
      | 'rare'
      | 'epic'
      | 'legendary'
      | 'mythic'
      | 'event_newyear'
      | 'event_valentine'
      | 'event_march8',
  ): void {
    if (!enabled) return;
    if (rarity !== 'mythic' && this.tryPlayCustomFile(ASSETS.audio.sfx.win, 0.6)) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const isEvent =
        rarity === 'event_newyear' || rarity === 'event_valentine' || rarity === 'event_march8';
      const chord =
        rarity === 'mythic'
          ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
          : rarity === 'legendary' || isEvent
            ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
            : rarity === 'epic'
              ? [493.88, 622.25, 739.99, 987.77]
              : rarity === 'rare'
                ? [440, 554.37, 659.25]
                : rarity === 'uncommon'
                  ? [415.3, 523.25, 622.25]
                  : [392, 493.88];

      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type =
          rarity === 'mythic'
            ? 'sawtooth'
            : rarity === 'legendary' || rarity === 'epic'
              ? 'triangle'
              : 'sine';
        const step = rarity === 'mythic' ? 0.062 : 0.07;
        const hold = rarity === 'mythic' ? 0.65 : 0.45;
        osc.frequency.setValueAtTime(freq, now + i * step);
        if (rarity === 'mythic') {
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(2400, now + i * step);
          osc.connect(filter);
          filter.connect(gain);
        } else {
          osc.connect(gain);
        }
        gain.gain.setValueAtTime(0.001, now + i * step);
        gain.gain.exponentialRampToValueAtTime(
          rarity === 'mythic' ? 0.085 : 0.095,
          now + i * step + 0.02,
        );
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * step + hold);
        gain.connect(ctx.destination);
        osc.start(now + i * step);
        osc.stop(now + i * step + hold + 0.04);
      });
    });
  }

  /**
   * Атмосферный мягкий аккорд старта в стиле PS1 BIOS.
   */
  public playPs1BootChime(enabled: boolean): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now + idx * 0.06);
        gain.gain.setValueAtTime(0.001, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.06 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.72);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.75);
      });
    });
  }

  /**
   * Прыжок в «НЕОН-РАЙДЕР 99».
   */
  public playJump(enabled: boolean): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    });
  }

  /**
   * Механический захват клешни в «КРАН-АВТОМАТ PS1».
   */
  public playClawGrab(enabled: boolean, success = false): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(success ? 440 : 180, now);
      osc.frequency.exponentialRampToValueAtTime(success ? 880 : 120, now + 0.12);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    });
  }

  /**
   * Синтезированная нота для «PS1 РИТМ-ПАД» (дорожки 0..3 + бит барабана).
   */
  public playSynthTone(
    enabled: boolean,
    freq: number,
    duration = 0.14,
    type: OscillatorType = 'triangle',
    volume = 0.075,
  ): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    });
  }

  /**
   * Безопасная вибрация DualShock через Vibration API (с проверкой поддержки).
   */
  public vibrate(enabled: boolean, pattern: number | number[] = 18): void {
    if (!enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore browser vibration restrictions
      }
    }
  }

  /**
   * Переворот и совпадение карточек в «Мурр-Мемори».
   */
  public playCardFlip(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    });
  }

  public playCardMatch(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      [587.33, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.001, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.085, now + i * 0.07 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.26);
      });
    });
  }

  /**
   * Хлопок штампа «ИСПОЛЬЗОВАНО» на купоне.
   */
  public playStamp(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    });
  }

  /**
   * Консольный PS1 «тик» при переключении вкладок, фильтров и кнопок интерфейса.
   */
  public playUiTick(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.022);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    });
  }

  /**
   * Чистый двухнотный PS1 «дзынь» при покупке, экипировке, подтверждении или открытии.
   */
  public playUiConfirm(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      [784, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.001, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.055 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.17);
      });
    });
  }

  /**
   * Короткий низкий консольный «бзз» при закрытии окна, отмене или нехватке монет.
   */
  public playUiBack(enabled: boolean): void {
    if (!enabled) return;

    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.075);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    });
  }

  /**
   * Мягкий плюшевый PS1-писк при тапе на мишку на кровати.
   */
  public playTeddySqueak(enabled: boolean): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const playChirp = (offset: number, f1: number, f2: number, dur: number) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f1, t);
        osc.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.55);
        osc.frequency.exponentialRampToValueAtTime(f1 * 0.9, t + dur);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.085, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      };
      playChirp(0, 620, 960, 0.09);
      playChirp(0.095, 720, 1080, 0.11);
    });
  }

  /**
   * Торжественная тёплая PS1-фанфара открытия секретной пасхалки!
   */
  public playEasterEggFanfare(enabled: boolean): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const seq = [
        {freq: 523.25, t: 0, dur: 0.16},
        {freq: 659.25, t: 0.11, dur: 0.16},
        {freq: 783.99, t: 0.22, dur: 0.18},
        {freq: 987.77, t: 0.34, dur: 0.18},
        {freq: 1046.5, t: 0.46, dur: 0.48},
      ];
      seq.forEach(({freq, t, dur}) => {
        const start = now + t;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.095, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.25, start);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + dur + 0.03);
        overtone.stop(start + dur + 0.03);
      });
    });
  }

  /**
   * Тихий уютный сонный «хррр» собачки в комнате Марины.
   */
  public playDogSnore(enabled: boolean): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(74, now + 0.34);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(16, now);
      lfoGain.gain.setValueAtTime(10, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.048, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.4);
      lfo.stop(now + 0.4);
    });
  }

  /**
   * Атмосферный PS1 голографический аккорд при появлении персонального котёнка в интро.
   */
  public playIntroHologramChord(enabled: boolean): void {
    if (!enabled) return;
    this.withContext((ctx) => {
      const now = ctx.currentTime;
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      chord.forEach((freq, i) => {
        const start = now + i * 0.085;
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(freq * 2, start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, start);
        filter.frequency.exponentialRampToValueAtTime(2600, start + 0.45);
        filter.frequency.exponentialRampToValueAtTime(900, start + 1.35);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.055, start + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 1.38);

        const shimmerGain = ctx.createGain();
        shimmerGain.gain.setValueAtTime(0.22, start);

        osc.connect(filter);
        shimmer.connect(shimmerGain);
        shimmerGain.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        shimmer.start(start);
        osc.stop(start + 1.42);
        shimmer.stop(start + 1.42);
      });
    });
  }
}

export const soundEngine = new SoundEngine();
