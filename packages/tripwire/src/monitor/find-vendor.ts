import type { Vendor } from "../shared/payment.js";

/** Matches a vendor by name, domain or payout address, ignoring case. */
export const findVendor = (vendors: Vendor[], query: string) => {
  const needle = query.trim().toLowerCase();
  return vendors.find((vendor) => [vendor.name, vendor.domain, vendor.address].some((field) => field.toLowerCase() === needle));
};
