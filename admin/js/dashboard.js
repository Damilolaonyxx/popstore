const productMetric = document.getElementById("metric-products");
const lowStockMetric = document.getElementById("metric-low-stock");
const outOfStockMetric = document.getElementById("metric-out-of-stock");
const lowStockThreshold = 5;

async function loadCatalogMetrics() {
  if (!productMetric && !lowStockMetric && !outOfStockMetric) return;
  try {
    const response = await fetch("/api/admin/products", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (response.status === 401) {
      window.location.replace("/admin/login.html");
      return;
    }
    if (!response.ok) throw new Error("Catalog request failed");
    const data = await response.json();
    const products = Array.isArray(data?.products) ? data.products : [];
    const tracked = products.filter((product) => Number.isInteger(product.quantity));
    const lowStock = tracked.filter((product) => product.quantity > 0 && product.quantity <= lowStockThreshold).length;
    const outOfStock = tracked.filter((product) => product.quantity === 0).length;

    if (productMetric) productMetric.textContent = new Intl.NumberFormat().format(products.length);
    if (lowStockMetric) lowStockMetric.textContent = new Intl.NumberFormat().format(lowStock);
    if (outOfStockMetric) outOfStockMetric.textContent = new Intl.NumberFormat().format(outOfStock);
  } catch {
    if (productMetric) productMetric.textContent = "—";
    if (lowStockMetric) lowStockMetric.textContent = "—";
    if (outOfStockMetric) outOfStockMetric.textContent = "—";
  }
}

loadCatalogMetrics();
