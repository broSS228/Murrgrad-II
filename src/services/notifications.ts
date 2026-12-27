import type {OwnedCoupon} from '../game/gameLogic';

type ToastListener = (message: string) => void;
let toastListener: ToastListener | null = null;

export function registerNotificationToastListener(listener: ToastListener | null): void {
  toastListener = listener;
}

/**
 * Сервис уведомлений об активации купонов.
 * На Этапе 4 сюда за 2 минуты подключается отправка в Telegram-бота Кошкомальчика.
 */
export async function notifyCouponActivated(coupon: OwnedCoupon): Promise<void> {
  const payload = {
    event: 'coupon_activated',
    couponId: coupon.id,
    itemId: coupon.itemId,
    title: coupon.title,
    rarity: coupon.rarity,
    usedAt: coupon.usedAt ?? new Date().toISOString(),
  };

  console.info('[Муррград · Уведомление Кошкомальчику]', payload);

  if (toastListener) {
    toastListener('Сигнал Кошкомальчику отправлен 💜');
  }
}
