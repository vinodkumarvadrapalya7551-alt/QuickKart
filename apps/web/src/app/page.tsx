import Storefront from "@/components/storefront";
import { demoProducts } from "@/lib/demo-products";

export default function HomePage() {
  return <Storefront products={demoProducts} />;
}
