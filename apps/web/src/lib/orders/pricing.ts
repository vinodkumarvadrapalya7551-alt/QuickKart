export const MAX_CART_LINES = 30;
export const MAX_ITEM_QUANTITY = 20;

const FREE_DELIVERY_THRESHOLD_PAISE = 19_900;
const DELIVERY_FEE_PAISE = 2_500;
const HANDLING_FEE_PAISE = 400;

export function calculateOrderFees(subtotalPaise: number) {
  return {
    deliveryPaise:
      subtotalPaise > 0 && subtotalPaise < FREE_DELIVERY_THRESHOLD_PAISE
        ? DELIVERY_FEE_PAISE
        : 0,
    handlingPaise: subtotalPaise > 0 ? HANDLING_FEE_PAISE : 0,
  };
}

export function formatPaise(amountPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amountPaise / 100);
}
