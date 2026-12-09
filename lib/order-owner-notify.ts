import "server-only";

import { getConfiguredAdminPhone } from "@/lib/admin-phone";
import { getProductsBySlugs } from "@/lib/catalog-db";
import { formatNumber, formatPrice } from "@/lib/format";
import { sendOrderPaidAdminSms } from "@/lib/kavenegar";
import { resolveOrderColorLabel } from "@/lib/order-display";
import { getOrderWithItems } from "@/lib/orders-db";
import { getPaymentByAuthority } from "@/lib/payments-db";
import { getPublicSiteUrl } from "@/lib/site-url";
import { isTelegramNotifyEnabled, sendTelegramMessage } from "@/lib/telegram";
import type { CartLine } from "@/lib/types";

function formatCartLines(lines: CartLine[]): string {
  if (lines.length === 0) return "—";
  const slugs = [...new Set(lines.map((line) => line.productSlug))];
  const bySlug = new Map(
    getProductsBySlugs(slugs).map((product) => [product.slug, product.name]),
  );
  return lines
    .map((line) => {
      const name = bySlug.get(line.productSlug) ?? line.productSlug;
      const colorLabel = resolveOrderColorLabel(line.productSlug, line.color);
      return [
        `• ${name}`,
        `  سایز: ${line.size} | رنگ: ${colorLabel} × ${formatNumber(line.quantity)}`,
      ].join("\n");
    })
    .join("\n");
}

function formatOrderItems(
  items: {
    productSlug: string;
    productName: string;
    size: string;
    color: string;
    quantity: number;
    unitPriceTomans: number;
  }[],
): string {
  if (items.length === 0) return "—";
  return items
    .map((line) => {
      const colorLabel = resolveOrderColorLabel(line.productSlug, line.color);
      return [
        `• ${line.productName}`,
        `  سایز: ${line.size} | رنگ: ${colorLabel} × ${formatNumber(line.quantity)} (${formatPrice(line.unitPriceTomans * line.quantity)})`,
      ].join("\n");
    })
    .join("\n");
}

function isOrderPaidSmsEnabled(): boolean {
  if (process.env.KAVENEGAR_ORDER_SMS_ENABLED === "false") return false;
  return Boolean(
    process.env.KAVENEGAR_API_KEY?.trim() && getConfiguredAdminPhone(),
  );
}

export async function notifyOwnerOrderPaid(
  authority: string,
  refId: string,
): Promise<void> {
  const payment = getPaymentByAuthority(authority);
  if (!payment) return;

  const tasks: Promise<void>[] = [];

  if (isTelegramNotifyEnabled()) {
    tasks.push(
      (async () => {
        const lines: string[] = [
          "✅ سفارش جدید — پرداخت موفق",
          "",
          `مبلغ: ${formatPrice(payment.amountTomans)}`,
          `کد پیگیری: ${refId}`,
        ];

        if (payment.orderId) {
          const bundle = getOrderWithItems(payment.orderId);
          if (bundle) {
            lines.push("", `شماره سفارش: #${formatNumber(bundle.order.id)}`);
            lines.push(`نام: ${bundle.order.shippingFullName}`);
            lines.push(`موبایل: ${bundle.order.shippingPhone}`);
            if (bundle.order.shippingCity) {
              lines.push(`شهر: ${bundle.order.shippingCity}`);
            }
            lines.push(`آدرس: ${bundle.order.shippingAddress}`);
            if (bundle.order.shippingPostalCode) {
              lines.push(`کد پستی: ${bundle.order.shippingPostalCode}`);
            }
            lines.push("", "محصولات:", formatOrderItems(bundle.items));
            const panelUrl = `${getPublicSiteUrl().replace(/\/$/, "")}/admin/orders`;
            lines.push("", `جزئیات در پنل: ${panelUrl}`);
          }
        } else if (payment.shipping) {
          lines.push("", `نام: ${payment.shipping.fullName}`);
          lines.push(`موبایل: ${payment.shipping.phone}`);
          if (payment.shipping.city) lines.push(`شهر: ${payment.shipping.city}`);
          lines.push(`آدرس: ${payment.shipping.address}`);
          if (payment.shipping.postalCode) {
            lines.push(`کد پستی: ${payment.shipping.postalCode}`);
          }
          lines.push("", "محصولات:", formatCartLines(payment.cart));
          lines.push(
            "",
            `جزئیات در پنل: ${getPublicSiteUrl().replace(/\/$/, "")}/admin/orders`,
          );
        } else {
          lines.push("", "محصولات:", formatCartLines(payment.cart));
          if (payment.mobile) lines.push(`موبایل: ${payment.mobile}`);
        }

        await sendTelegramMessage(lines.join("\n"));
      })(),
    );
  }

  if (isOrderPaidSmsEnabled()) {
    tasks.push(
      (async () => {
        const adminPhone = getConfiguredAdminPhone();
        if (!adminPhone) return;

        let orderId = "0";
        let customerName = "مشتری";

        if (payment.orderId) {
          const bundle = getOrderWithItems(payment.orderId);
          if (bundle) {
            orderId = String(bundle.order.id);
            customerName = bundle.order.shippingFullName.trim() || customerName;
          }
        } else if (payment.shipping) {
          customerName = payment.shipping.fullName.trim() || customerName;
        }

        const result = await sendOrderPaidAdminSms(adminPhone, {
          customerName,
          orderId,
          amountTomans: String(payment.amountTomans),
        });
        if (!result.ok) {
          throw new Error(result.error);
        }
      })(),
    );
  }

  if (tasks.length === 0) return;

  await Promise.all(tasks);
}