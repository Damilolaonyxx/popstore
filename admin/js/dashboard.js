const productMetric = document.getElementById("metric-products");

if (productMetric && Array.isArray(window.AdminCatalogData)) {
  productMetric.textContent = new Intl.NumberFormat().format(window.AdminCatalogData.length);
}
