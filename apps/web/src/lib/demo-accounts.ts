// Public demo logins, one per role. These accounts are seeded by the
// `seed_demo_catalog_and_accounts` database migration. Their credentials are
// intentionally public, so demo staff accounts skip the admin IP allow-list and MFA.
export const DEMO_EMAIL_DOMAIN = "demo.quickkart.in";

export type DemoAccount = { role: string; label: string; email: string; password: string };

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: "CUSTOMER", label: "Customer", email: `customer@${DEMO_EMAIL_DOMAIN}`, password: "Customer@123" },
  { role: "ADMIN", label: "Admin", email: `admin@${DEMO_EMAIL_DOMAIN}`, password: "Admin@12345" },
  { role: "CATALOG_MANAGER", label: "Catalog manager", email: `catalog@${DEMO_EMAIL_DOMAIN}`, password: "Catalog@1234" },
  { role: "ORDER_MANAGER", label: "Order manager", email: `orders@${DEMO_EMAIL_DOMAIN}`, password: "Orders@1234" },
  { role: "SUPPORT", label: "Support", email: `support@${DEMO_EMAIL_DOMAIN}`, password: "Support@1234" },
];

export function isDemoEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`));
}
