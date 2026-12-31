import "server-only";

import {
  getMahakOrderPost,
  listLinkedSaleLines,
  listRetryableMahakOrderPosts,
  reserveLocalStockForOrder,
  upsertMahakOrderPost,
} from "@/lib/mahak-order-db";
import {
  buildMahakPaidSalePayload,
  parseMahakSaveSaleResult,
  resolveMahakSaleContext,
} from "@/lib/mahak-order-payload";
import {
  fetchMahakSaleContextObjects,
  isMahakConfigured,
  loginMahak,
  saveMahakAllData,
} from "@/lib/mahak";
import { getOrderWithItems } from "@/lib/orders-db";
import { getPaymentByAuthority } from "@/lib/payments-db";

export async function postPaidPaymentToMahak(
  authority: string,
): Promise<void> {
  if (!isMahakConfigured()) return;

  const existing = getMahakOrderPost(authority);
  if (existing?.status === "posted" || existing?.status === "skipped") return;

  const payment = getPaymentByAuthority(authority);
  if (!payment || payment.status !== "paid") return;

  if (!payment.orderId) {
    upsertMahakOrderPost({
      paymentAuthority: authority,
      orderId: null,
      status: "skipped",
      lastError: "سفارش سایت برای این پرداخت ساخته نشده",
    });
    return;
  }

  const bundle = getOrderWithItems(payment.orderId);
  if (!bundle) {
    upsertMahakOrderPost({
      paymentAuthority: authority,
      orderId: payment.orderId,
      status: "failed",
      lastError: "سفارش پیدا نشد",
      incrementAttempt: true,
    });
    return;
  }

  const { linked, unlinkedCount } = listLinkedSaleLines(payment.orderId);
  if (linked.length === 0) {
    upsertMahakOrderPost({
      paymentAuthority: authority,
      orderId: payment.orderId,
      status: "skipped",
      lastError:
        unlinkedCount > 0
          ? "هیچ قلم سفارش به محک وصل نیست"
          : "قلم سفارش خالی است",
    });
    return;
  }

  reserveLocalStockForOrder(payment.orderId, linked);
  upsertMahakOrderPost({
    paymentAuthority: authority,
    orderId: payment.orderId,
    status: "pending",
    lastError:
      unlinkedCount > 0
        ? `${unlinkedCount} قلم بدون لینک محک در فاکتور نیامد`
        : null,
  });

  try {
    const session = await loginMahak();
    const objects = await fetchMahakSaleContextObjects();
    const context = resolveMahakSaleContext({
      loginVisitorId: session.visitorId,
      objects,
    });
    const payload = buildMahakPaidSalePayload({
      orderClientId: payment.orderId,
      paidAt: new Date(),
      amountTomans: payment.amountTomans,
      trackingCode: payment.refId || authority,
      customer: {
        personClientId: bundle.order.userId,
        fullName: bundle.order.shippingFullName,
        phone: bundle.order.shippingPhone,
        city: bundle.order.shippingCity,
        address: bundle.order.shippingAddress,
        postalCode: bundle.order.shippingPostalCode,
      },
      lines: linked.map((line) => ({
        orderDetailClientId: line.orderItemId,
        productDetailId: line.mahakProductDetailId,
        quantity: line.quantity,
        unitPriceTomans: line.unitPriceTomans,
        description: `${line.productName} / ${line.color} / ${line.size}`,
      })),
      context,
    });

    const body = await saveMahakAllData(payload);
    const parsed = parseMahakSaveSaleResult(body);
    if (!parsed.ok) {
      throw new Error(parsed.error ?? "ثبت فاکتور در محک ناموفق بود");
    }

    upsertMahakOrderPost({
      paymentAuthority: authority,
      orderId: payment.orderId,
      status: "posted",
      mahakOrderId: parsed.mahakOrderId,
      mahakOrderCode: parsed.mahakOrderCode,
      lastError:
        unlinkedCount > 0
          ? `${unlinkedCount} قلم بدون لینک محک در فاکتور نیامد`
          : null,
      incrementAttempt: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "ثبت فاکتور در محک ناموفق بود";
    console.error("[mahak-order]", authority, message);
    upsertMahakOrderPost({
      paymentAuthority: authority,
      orderId: payment.orderId,
      status: "failed",
      lastError: message,
      incrementAttempt: true,
    });
  }
}

export async function retryPendingMahakOrderPosts(): Promise<void> {
  if (!isMahakConfigured()) return;
  for (const row of listRetryableMahakOrderPosts()) {
    await postPaidPaymentToMahak(row.paymentAuthority);
  }
}
