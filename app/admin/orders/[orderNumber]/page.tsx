import { AdminOrdersPage } from "../page";

export default async function DirectAdminOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  return <AdminOrdersPage initialOrderNumber={decodeURIComponent(orderNumber)} />;
}
