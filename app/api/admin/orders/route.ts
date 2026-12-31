import { assertAdmin } from "@/lib/admin-auth";
import {
  getMahakOrderPostByOrderId,
  mahakOrderPostLabel,
} from "@/lib/mahak-order-db";
import {
  isOrderShipped,
  orderShipmentLabel,
  resolveOrderColorLabel,
} from "@/lib/order-display";
import { listOrdersForAdmin } from "@/lib/orders-db";

export async function GET(request: Request) {
  try {
    assertAdmin(request);
  } catch (response) {
    if (response instanceof Response) return response;
    throw response;
  }

  const orders = listOrdersForAdmin().map((order) => {
    const mahakPost = getMahakOrderPostByOrderId(order.id);
    return {
      ...order,
      createdAt: order.createdAt.toISOString(),
      shipmentLabel: orderShipmentLabel(order.status),
      shipped: isOrderShipped(order.status),
      mahakPostStatus: mahakPost?.status ?? null,
      mahakPostLabel: mahakOrderPostLabel(mahakPost?.status ?? null),
      mahakPostError: mahakPost?.lastError ?? null,
      items: order.items.map((item) => ({
        ...item,
        colorLabel: resolveOrderColorLabel(item.productSlug, item.color),
      })),
    };
  });

  return Response.json({ orders });
}
