import Link from "next/link";
import AdminMfaSetup from "@/components/admin-mfa-setup";
import { getSession } from "@/lib/auth/session";
import "./admin.css";

const adminRoles = ["ADMIN", "CATALOG_MANAGER", "ORDER_MANAGER", "SUPPORT"];

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) {
    return <main className="admin-page"><section className="admin-auth-card"><p className="eyebrow">QUICKKART ADMIN</p><h1>Sign in required</h1><p>Sign in with an administrator account to continue.</p><Link href="/">Return to storefront</Link></section></main>;
  }
  if (!adminRoles.includes(session.role)) {
    return <main className="admin-page"><section className="admin-auth-card"><p className="eyebrow">ACCESS RESTRICTED</p><h1>Admin role required</h1><p>This account does not have permission to access admin tools.</p><Link href="/">Return to storefront</Link></section></main>;
  }
  if (!session.mfaVerified) {
    return <main className="admin-page"><AdminMfaSetup /></main>;
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div><p className="eyebrow">QUICKKART OPERATIONS</p><h1>Admin console</h1></div>
        <span className="role-badge">{session.role.replaceAll("_", " ")}</span>
      </header>
      <section className="admin-overview">
        <article><span>Catalog</span><strong>Product management API ready</strong><small>Protected by role, MFA, IP allow-list and audit log</small></article>
        <article><span>Orders</span><strong>Order operations API ready</strong><small>Status transitions are validated and audited</small></article>
        <article><span>Security</span><strong>Authenticator verified</strong><small>Admin access is restricted to configured IP addresses</small></article>
      </section>
      <p className="admin-disclaimer">Operational data and write tools are exposed through protected APIs; connect an approved admin UI before production use.</p>
      <Link href="/">Return to storefront</Link>
    </main>
  );
}
