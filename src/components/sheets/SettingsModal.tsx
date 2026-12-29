import React, {useEffect, useRef, useState} from 'react';
import {
  Copy,
  Download,
  Eye,
  FastForward,
  FileDown,
  FileUp,
  FlaskConical,
  Gamepad2,
  Grid2x2,
  HardDrive,
  Monitor,
  RotateCcw,
  Sparkles,
  Tv,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  CUSTOM_FUR_COLOR_PRESETS,
  EYE_COLOR_PRESETS,
  FUR_PRESETS,
} from '../../config/assets';
import {buildSaveFileName} from '../../game/saveBackup';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {KittenCharacter} from '../KittenCharacter';
import {PixelIcon, Ps1Screws, Ps1ToggleSwitch} from '../ui/Ps1Hardware';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export const SettingsModal: React.FC<SettingsModalProps> = ({isOpen, onClose}) => {
  const {
    state,
    crtEnabled,
    setCrtEnabled,
    setExperimentalPref,
    triggerHapticFeedback,
    setAppearance,
    exportSaveBackupCode,
    importSaveBackupCode,
    openDebugAuth,
    showToast,
  } = useGameStore();
  const sfx = state.preferences.soundEnabled;

  const [exportedCode, setExportedCode] = useState<string>('');
  const [importInput, setImportInput] = useState<string>('');
  const [backupFeedback, setBackupFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupFeedbackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (backupFeedback && backupFeedbackRef.current) {
      backupFeedbackRef.current.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  }, [backupFeedback]);

  useEffect(() => {
    if (!isOpen) {
      setBackupFeedback(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playUiBack(sfx);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, sfx]);

  if (!isOpen) return null;

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleResetAppearance = () => {
    soundEngine.playUiBack(sfx);
    setAppearance({
      furPresetId: 'ginger',
      customFurColor: null,
      leftEyeColor: 'purple',
      rightEyeColor: 'purple',
      heterochromia: false,
      customTintEnabled: false,
      customHue: 0,
      customSaturate: 100,
      customBrightness: 100,
    });
  };

  const handleExportSave = async () => {
    soundEngine.playUiConfirm(sfx);
    const code = exportSaveBackupCode();
    setExportedCode(code);
    const copied = await copyTextSafe(code);
    if (copied) {
      showToast('Код MURR1 скопирован! Сохрани его в Заметках 💾');
      setBackupFeedback({kind: 'ok', text: 'Код сохранения скопирован в буфер обмена!'});
    } else {
      showToast('Код готов! Скопируй его из окна ниже 💾');
      setBackupFeedback({kind: 'ok', text: 'Код сформирован — выдели и скопируй его ниже.'});
    }
  };

  const handleDownloadSaveFile = () => {
    soundEngine.playUiConfirm(sfx);
    const code = exportSaveBackupCode();
    setExportedCode(code);
    try {
      const blob = new Blob([code], {type: 'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = buildSaveFileName();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Файл сохранения .murr скачан 💾');
      setBackupFeedback({kind: 'ok', text: 'Файл .murr сохранён на устройство!'});
    } catch {
      setBackupFeedback({
        kind: 'err',
        text: 'Не удалось скачать файл — используй кнопку копирования кода.',
      });
    }
  };

  const applyImportedText = (rawText: string) => {
    const res = importSaveBackupCode(rawText, {reload: true});
    if (!res.ok) {
      soundEngine.playUiBack(sfx);
      setBackupFeedback({kind: 'err', text: res.error ?? 'Неверный код сохранения.'});
      return;
    }
    soundEngine.playUiConfirm(sfx);
    setImportInput('');
    setBackupFeedback({kind: 'ok', text: 'Сейв проверен и загружен! Перезагружаем... 💜'});
  };

  const handleImportSave = () => {
    applyImportedText(importInput);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      soundEngine.playUiBack(sfx);
      setBackupFeedback({kind: 'err', text: 'Файл слишком большой — это не сохранение Муррграда.'});
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      applyImportedText(text);
    };
    reader.onerror = () => {
      soundEngine.playUiBack(sfx);
      setBackupFeedback({kind: 'err', text: 'Не удалось прочитать файл сохранения.'});
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Настройки"
      data-testid="settings-modal"
      className="absolute inset-0 z-[56] flex items-center justify-center bg-[#090412]/72 px-2.5 pt-[max(env(safe-area-inset-top),28px)] pb-[max(env(safe-area-inset-bottom),16px)] backdrop-blur-[3px] min-[500px]:pt-[42px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="ps1-window animate-sheet-up flex max-h-full w-full flex-col p-2.5 text-[#f5eeff]">
        <Ps1Screws inset="normal" />

        {/* Отдельная рельефная шапка окна (Title Bar) */}
        <div className="ps1-titlebar mb-2.5 flex shrink-0 items-center justify-between gap-2 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <PixelIcon name="settings" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
            <h2 className="font-pixel truncate text-[11px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
              НАСТРОЙКИ
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Закрыть настройки"
            className="ps1-btn pointer-events-auto relative z-30 flex h-8 w-8 shrink-0 items-center justify-center text-[#f5eeff]"
          >
            <PixelIcon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Скроллируемое содержимое настроек */}
        <div className="soft-scroll flex-1 space-y-3 overflow-y-auto px-0.5 pb-4">
          <section
            data-testid="experimental-features-section"
            aria-labelledby="experimental-section-title"
            className="space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <span className="ps1-btn-active inline-flex items-center gap-1.5 px-2.5 py-1 font-pixel-body text-[12px] font-bold text-white uppercase">
                <FlaskConical className="h-3.5 w-3.5 text-[#f0abfc]" aria-hidden="true" />
                <span id="experimental-section-title">Экспериментальные функции 🧪</span>
              </span>
            </div>

            {/* 1. Физический ретро-тумблер «CRT-экран (ретро PS1)» */}
            <div className="ps1-module flex items-center justify-between gap-2.5 p-2.5">
              <Ps1Screws inset="tight" />
              <div className="flex min-w-0 items-start gap-2">
                <span className="ps1-lcd mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center text-[#e879f9]">
                  <Monitor className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-pixel-body text-[13.5px] leading-snug font-bold text-white">
                    CRT-экран (ретро PS1)
                  </div>
                  <p className="mt-0.5 font-pixel-body text-[12px] leading-snug font-medium text-[#cbb8eb]">
                    Сканлайны и PS1-ритм анимации. Можно выключить для чистого экрана.
                  </p>
                </div>
              </div>

              <Ps1ToggleSwitch
                checked={crtEnabled}
                onChange={() => {
                  soundEngine.playUiConfirm(sfx);
                  setCrtEnabled(!crtEnabled);
                }}
                ariaLabel="CRT-экран (ретро PS1)"
                testId="settings-crt-toggle"
              />
            </div>

            {/* 5 новых экспериментальных PS1-тумблеров */}
            <div className="ps1-module space-y-2 p-2.5" data-testid="experimental-ps1-toggles">
              <Ps1Screws inset="tight" />
              <div className="font-pixel-body text-[11.5px] font-bold text-[#f0abfc] uppercase">
                PS1 Hardware &amp; Графика
              </div>

              {/* 1. PS1 Vertex Wobble */}
              <div className="ps1-lcd flex items-center justify-between gap-2 p-2">
                <div className="flex min-w-0 items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#c084fc]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-pixel-body text-[12.5px] leading-snug font-bold text-white">
                      PS1 Vertex Wobble
                    </div>
                    <p className="font-pixel-body text-[11px] leading-snug text-[#cbb8eb]">
                      Фирменное «дрожание» 3D-полигонов (GTE 1997).
                    </p>
                  </div>
                </div>
                <Ps1ToggleSwitch
                  checked={state.preferences.vertexWobble}
                  onChange={() => {
                    const next = !state.preferences.vertexWobble;
                    setExperimentalPref('vertexWobble', next);
                    showToast(next ? 'Vertex Wobble (GTE) включён 🔺' : 'Vertex Wobble выключен');
                  }}
                  ariaLabel="PS1 Vertex Wobble"
                  testId="settings-vertex-wobble-toggle"
                />
              </div>

              {/* 2. 16-bit Dithering */}
              <div className="ps1-lcd flex items-center justify-between gap-2 p-2">
                <div className="flex min-w-0 items-start gap-2">
                  <Grid2x2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7dd3fc]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-pixel-body text-[12.5px] leading-snug font-bold text-white">
                      16-bit Dithering
                    </div>
                    <p className="font-pixel-body text-[11px] leading-snug text-[#cbb8eb]">
                      Пиксельная сетка 16-битной палитры поверх сцены.
                    </p>
                  </div>
                </div>
                <Ps1ToggleSwitch
                  checked={state.preferences.dithering16Bit}
                  onChange={() => {
                    const next = !state.preferences.dithering16Bit;
                    setExperimentalPref('dithering16Bit', next);
                    showToast(next ? '16-bit Dithering включён 🟩' : '16-bit Dithering выключен');
                  }}
                  ariaLabel="16-bit Dithering"
                  testId="settings-dithering-toggle"
                />
              </div>

              {/* 3. CRT Curvature & RGB */}
              <div className="ps1-lcd flex items-center justify-between gap-2 p-2">
                <div className="flex min-w-0 items-start gap-2">
                  <Tv className="mt-0.5 h-4 w-4 shrink-0 text-[#f472b6]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-pixel-body text-[12.5px] leading-snug font-bold text-white">
                      CRT Curvature &amp; RGB
                    </div>
                    <p className="font-pixel-body text-[11px] leading-snug text-[#cbb8eb]">
                      Выпуклый кинескоп и хроматическая окантовка RGB.
                    </p>
                  </div>
                </div>
                <Ps1ToggleSwitch
                  checked={state.preferences.crtCurvatureRgb}
                  onChange={() => {
                    const next = !state.preferences.crtCurvatureRgb;
                    setExperimentalPref('crtCurvatureRgb', next);
                    showToast(next ? 'CRT-кинескоп & RGB включены 📺' : 'CRT-кинескоп выключен');
                  }}
                  ariaLabel="CRT Curvature и RGB"
                  testId="settings-crt-curvature-toggle"
                />
              </div>

              {/* 4. DualShock Haptics */}
              <div className="ps1-lcd flex items-center justify-between gap-2 p-2">
                <div className="flex min-w-0 items-start gap-2">
                  <Gamepad2 className="mt-0.5 h-4 w-4 shrink-0 text-[#86efac]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-pixel-body text-[12.5px] leading-snug font-bold text-white">
                      DualShock Haptics
                    </div>
                    <p className="font-pixel-body text-[11px] leading-snug text-[#cbb8eb]">
                      Виброотклик и микро-тряска экрана в аркадах и кейсах.
                    </p>
                  </div>
                </div>
                <Ps1ToggleSwitch
                  checked={state.preferences.dualshockHaptics}
                  onChange={() => {
                    const next = !state.preferences.dualshockHaptics;
                    setExperimentalPref('dualshockHaptics', next);
                    if (next) {
                      triggerHapticFeedback('medium');
                    }
                    showToast(next ? 'DualShock Haptics включены 🎮' : 'DualShock Haptics выключены');
                  }}
                  ariaLabel="DualShock Haptics"
                  testId="settings-dualshock-toggle"
                />
              </div>

              {/* 5. Турбо-кейсы (2.5x) */}
              <div className="ps1-lcd flex items-center justify-between gap-2 p-2">
                <div className="flex min-w-0 items-start gap-2">
                  <FastForward className="mt-0.5 h-4 w-4 shrink-0 text-[#fde047]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-pixel-body text-[12.5px] leading-snug font-bold text-white">
                      Турбо-кейсы (2.5x)
                    </div>
                    <p className="font-pixel-body text-[11px] leading-snug text-[#cbb8eb]">
                      Ускоренная прокрутка рулетки кейсов без ожидания.
                    </p>
                  </div>
                </div>
                <Ps1ToggleSwitch
                  checked={state.preferences.turboCases}
                  onChange={() => {
                    const next = !state.preferences.turboCases;
                    setExperimentalPref('turboCases', next);
                    showToast(next ? 'Турбо-кейсы 2.5x включены ⚡' : 'Обычная скорость рулетки');
                  }}
                  ariaLabel="Турбо-кейсы 2.5x"
                  testId="settings-turbo-cases-toggle"
                />
              </div>
            </div>

            {/* Доступ в Дебаг-панель (требует ключ доступа) */}
            <div className="ps1-module space-y-2 p-2.5">
              <Ps1Screws inset="tight" />
              <div className="flex items-start gap-2">
                <span className="ps1-lcd mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center text-[#f0abfc]">
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-pixel-body text-[13px] leading-snug font-bold text-white">
                    Инструменты разработчика
                  </div>
                  <p className="mt-0.5 font-pixel-body text-[11.5px] leading-snug text-[#cbb8eb]">
                    Выдача скинов, кейсов, тест праздников и калибровка (нужен ключ доступа).
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="settings-open-debug-btn"
                onClick={() => {
                  soundEngine.playUiConfirm(sfx);
                  onClose();
                  openDebugAuth();
                }}
                className="ps1-btn-primary flex min-h-[42px] w-full items-center justify-center gap-2 px-3 py-2 font-pixel-body text-[12.5px] font-bold text-white uppercase"
              >
                <Ps1Screws inset="tight" />
                <span>🛠 ОТКРЫТЬ ДЕБАГ-ПАНЕЛЬ</span>
              </button>
            </div>

            {/* 2. Секция «Кастомный окрас и цвет глаз (Экспериментально)» */}
            <div className="ps1-module p-2.5">
              <Ps1Screws inset="tight" />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-pixel-body text-[13.5px] leading-snug font-bold text-white">
                    Кастомный окрас и цвет глаз
                  </h3>
                  <p className="mt-0.5 font-pixel-body text-[12px] leading-snug font-medium text-[#cbb8eb]">
                    Меняй окрас шерсти, пастельный оттенок и глаза котёнка в реальном времени.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetAppearance}
                  className="ps1-btn inline-flex shrink-0 items-center gap-1 px-2 py-1 font-pixel-body text-[11px] font-bold text-[#e9d5ff] uppercase"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Сброс</span>
                </button>
              </div>

              {/* Живое мини-превью котёнка в утопленном LCD-окне */}
              <div className="ps1-lcd mt-2 flex items-center justify-center py-1.5">
                <KittenCharacter
                  mood="normal"
                  interactive={false}
                  sizeClass="h-[116px] w-[116px]"
                />
              </div>

              {/* 5 чистых PNG-окрасов */}
              <div className="mt-2.5">
                <div className="mb-1.5 font-pixel-body text-[11.5px] font-bold text-[#d8b4fe] uppercase">
                  5 чистых окрасов шерсти
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {FUR_PRESETS.map((fur) => {
                    const active =
                      !state.appearance.customFurColor && state.appearance.furPresetId === fur.id;
                    return (
                      <button
                        key={fur.id}
                        type="button"
                        data-testid={`fur-preset-${fur.id}`}
                        onClick={() => {
                          soundEngine.playUiTick(sfx);
                          setAppearance({furPresetId: fur.id, customFurColor: null});
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-pixel-body text-[12px] font-bold ${
                          active ? 'ps1-btn-active' : 'ps1-btn'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-[2px] border border-black/70"
                          style={{backgroundColor: fur.swatch}}
                        />
                        <span>{fur.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Кастомный оттенок / палитра шерсти */}
              <div className="ps1-lcd mt-2.5 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-pixel-body text-[11.5px] font-bold text-[#d8b4fe]">
                    Кастомный оттенок (нос, ушки и глаза чистые)
                  </span>
                  {state.appearance.customFurColor && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiBack(sfx);
                        setAppearance({customFurColor: null});
                      }}
                      className="font-pixel-body text-[11px] font-bold text-[#f0abfc] underline"
                    >
                      Убрать
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {CUSTOM_FUR_COLOR_PRESETS.map((preset) => {
                    const active =
                      state.appearance.customFurColor?.toUpperCase() === preset.hex.toUpperCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`custom-fur-${preset.id}`}
                        onClick={() => {
                          soundEngine.playUiTick(sfx);
                          setAppearance({
                            furPresetId: 'white',
                            customFurColor: preset.hex,
                            customTintEnabled: false,
                          });
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 font-pixel-body text-[11.5px] font-bold ${
                          active ? 'ps1-btn-active' : 'ps1-btn'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-[2px] border border-black/70"
                          style={{backgroundColor: preset.hex}}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}

                  <label
                    data-testid="custom-fur-picker-label"
                    className="ps1-btn inline-flex cursor-pointer items-center gap-1 px-2 py-1 font-pixel-body text-[11.5px] font-bold"
                  >
                    <input
                      type="color"
                      aria-label="Выбрать свой цвет шерсти котёнка"
                      data-testid="custom-fur-color-picker"
                      value={state.appearance.customFurColor ?? '#C084FC'}
                      onChange={(e) =>
                        setAppearance({
                          furPresetId: 'white',
                          customFurColor: e.target.value.toUpperCase(),
                          customTintEnabled: false,
                        })
                      }
                      className="h-3.5 w-3.5 cursor-pointer rounded-[2px] border-0 bg-transparent p-0"
                    />
                    <span>Свой</span>
                  </label>
                </div>
              </div>

              {/* Выбор цвета глаз и переключатель гетерохромии */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-pixel-body text-[11.5px] font-bold text-[#d8b4fe] uppercase">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  {state.appearance.heterochromia ? 'Левый глаз' : 'Цвет глаз'}
                </span>
                <button
                  type="button"
                  data-testid="heterochromia-toggle"
                  onClick={() => {
                    soundEngine.playUiTick(sfx);
                    setAppearance({
                      heterochromia: !state.appearance.heterochromia,
                      rightEyeColor: !state.appearance.heterochromia
                        ? state.appearance.leftEyeColor === 'sky'
                          ? 'pink'
                          : 'sky'
                        : state.appearance.leftEyeColor,
                    });
                  }}
                  aria-pressed={state.appearance.heterochromia}
                  className={`px-2 py-1 font-pixel-body text-[11px] font-bold uppercase ${
                    state.appearance.heterochromia ? 'ps1-btn-active' : 'ps1-btn'
                  }`}
                >
                  Гетерохромия: {state.appearance.heterochromia ? 'ВКЛ' : 'ВЫКЛ'}
                </button>
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {EYE_COLOR_PRESETS.map((eye) => {
                  const active = state.appearance.leftEyeColor === eye.id;
                  return (
                    <button
                      key={`left-${eye.id}`}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiTick(sfx);
                        setAppearance(
                          state.appearance.heterochromia
                            ? {leftEyeColor: eye.id}
                            : {leftEyeColor: eye.id, rightEyeColor: eye.id},
                        );
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 font-pixel-body text-[11.5px] font-bold ${
                        active ? 'ps1-btn-active' : 'ps1-btn'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-[2px] border border-white/60"
                        style={{backgroundColor: eye.hex}}
                      />
                      <span>{eye.label}</span>
                    </button>
                  );
                })}
              </div>

              {state.appearance.heterochromia && (
                <div className="mt-2.5">
                  <div className="mb-1.5 font-pixel-body text-[11.5px] font-bold text-[#f0abfc] uppercase">
                    Правый глаз
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EYE_COLOR_PRESETS.map((eye) => {
                      const active = state.appearance.rightEyeColor === eye.id;
                      return (
                        <button
                          key={`right-${eye.id}`}
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTick(sfx);
                            setAppearance({rightEyeColor: eye.id});
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 font-pixel-body text-[11.5px] font-bold ${
                            active ? 'ps1-btn-active' : 'ps1-btn'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-[2px] border border-white/60"
                            style={{backgroundColor: eye.hex}}
                          />
                          <span>{eye.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 3. Секция «КАРТА ПАМЯТИ PS1» */}
          <section
            data-testid="memory-card-backup-section"
            aria-labelledby="memory-card-title"
            className="space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <span className="ps1-btn-active inline-flex items-center gap-1.5 px-2.5 py-1 font-pixel-body text-[12px] font-bold text-white uppercase">
                <HardDrive className="h-3.5 w-3.5 text-[#7dd3fc]" aria-hidden="true" />
                <span id="memory-card-title">КАРТА ПАМЯТИ PS1 💾</span>
              </span>
            </div>

            <div className="ps1-module space-y-2.5 p-2.5">
              <Ps1Screws inset="tight" />
              <p className="font-pixel-body text-[12px] leading-snug text-[#cbb8eb]">
                Полный перенос прогресса: монеты, уровень, гардероб, сеты 1–3, купоны, трофеи,
                праздники и рекорды. Сохрани код в Заметках или скачай файл.
              </p>

              {/* Экспорт: копировать код или скачать .murr */}
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="export-save-btn"
                  onClick={() => void handleExportSave()}
                  className="ps1-btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 px-3 py-2 font-pixel-body text-[12.5px] font-bold text-white uppercase"
                >
                  <Ps1Screws inset="tight" />
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Скопировать код сохранения</span>
                </button>

                <button
                  type="button"
                  data-testid="download-save-btn"
                  onClick={handleDownloadSaveFile}
                  className="ps1-btn flex min-h-[40px] w-full items-center justify-center gap-2 px-3 py-2 font-pixel-body text-[12px] font-bold text-[#e9d5ff] uppercase"
                >
                  <FileDown className="h-4 w-4 shrink-0 text-[#7dd3fc]" aria-hidden="true" />
                  <span>Скачать файл (.murr)</span>
                </button>
              </div>

              {exportedCode && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-pixel-body text-[11px] font-bold text-[#7dd3fc]">
                    <span className="inline-flex items-center gap-1">
                      <Download className="h-3 w-3" aria-hidden="true" />
                      Код карты памяти (MURR1):
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleExportSave()}
                      className="text-[#f0abfc] underline"
                    >
                      Копировать ещё раз
                    </button>
                  </div>
                  <textarea
                    readOnly
                    data-testid="exported-save-code"
                    value={exportedCode}
                    rows={2}
                    onFocus={(e) => e.currentTarget.select()}
                    className="ps1-lcd w-full resize-none p-2 font-pixel-body text-[11px] leading-snug text-[#e9ddff] outline-none"
                  />
                </div>
              )}

              {/* Импорт: вставить код или выбрать .murr / .json */}
              <div className="border-t border-white/10 pt-2.5">
                <label
                  htmlFor="import-save-input"
                  className="mb-1.5 block font-pixel-body text-[11.5px] font-bold text-[#d8b4fe]"
                >
                  Восстановить прогресс из кода или файла:
                </label>
                <textarea
                  id="import-save-input"
                  data-testid="import-save-input"
                  value={importInput}
                  onChange={(e) => {
                    setImportInput(e.target.value);
                    if (backupFeedback) setBackupFeedback(null);
                  }}
                  placeholder="Вставь код MURR1:..."
                  rows={2}
                  className="ps1-lcd w-full resize-none p-2 font-pixel-body text-[12px] leading-snug text-white placeholder-[#8e78b5] outline-none focus:border-[#e879f9]"
                />
                <div className="mt-2 space-y-2">
                  <button
                    type="button"
                    data-testid="import-save-btn"
                    onClick={handleImportSave}
                    className="ps1-btn flex min-h-[44px] w-full items-center justify-center gap-2 px-3 py-2 font-pixel-body text-[12.5px] font-bold text-[#faf5ff] uppercase"
                  >
                    <Upload className="h-4 w-4 shrink-0 text-[#f0abfc]" aria-hidden="true" />
                    <span>Загрузить код сохранения</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".murr,.json,.txt,text/plain,application/json"
                    data-testid="import-save-file-input"
                    aria-label="Выбрать файл сохранения .murr или .json"
                    onChange={handleImportFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="import-save-file-btn"
                    onClick={() => {
                      soundEngine.playUiTick(sfx);
                      fileInputRef.current?.click();
                    }}
                    className="ps1-btn flex min-h-[40px] w-full items-center justify-center gap-2 px-3 py-2 font-pixel-body text-[12px] font-bold text-[#e9d5ff] uppercase"
                  >
                    <FileUp className="h-4 w-4 shrink-0 text-[#86efac]" aria-hidden="true" />
                    <span>Загрузить из файла (.murr / .json)</span>
                  </button>
                </div>
              </div>

              {backupFeedback && (
                <div
                  ref={backupFeedbackRef}
                  role="status"
                  data-testid="backup-feedback-status"
                  className={`ps1-lcd px-2.5 py-2 font-pixel-body text-[12px] font-bold ${
                    backupFeedback.kind === 'ok'
                      ? 'border-[#34d399] text-[#86efac]'
                      : 'border-[#fb7185] text-[#fda4af]'
                  }`}
                >
                  {backupFeedback.text}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
