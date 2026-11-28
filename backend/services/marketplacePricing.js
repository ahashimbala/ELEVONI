const money = (value) => Math.round(Number(value) * 100) / 100;

export const calculateMarketplaceAmounts = ({ quantity, unitPrice, deliveryCost = 0, commissionRate = 5 }) => {
  const values = [quantity, unitPrice, deliveryCost, commissionRate].map(Number);
  const [normalizedQuantity, normalizedUnitPrice, normalizedDeliveryCost, normalizedRate] = values;
  if (!Number.isFinite(normalizedQuantity) || normalizedQuantity <= 0 ||
      !Number.isFinite(normalizedUnitPrice) || normalizedUnitPrice <= 0 ||
      !Number.isFinite(normalizedDeliveryCost) || normalizedDeliveryCost < 0 ||
      !Number.isFinite(normalizedRate) || normalizedRate < 0 || normalizedRate > 100) {
    throw new Error("Invalid marketplace quotation amounts");
  }
  const productSubtotal = money(normalizedQuantity * normalizedUnitPrice);
  const commissionAmount = money(productSubtotal * normalizedRate / 100);
  const totalAmount = money(productSubtotal + normalizedDeliveryCost);
  const vendorNetAmount = money(productSubtotal - commissionAmount + normalizedDeliveryCost);
  return { productSubtotal, commissionAmount, totalAmount, vendorNetAmount };
};
