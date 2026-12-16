/* Simple, buyer-editable external upgrade destination. */
const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test";
window.STRIPE_PAYMENT_LINK = STRIPE_PAYMENT_LINK;

function wireProUpgradeLinks() {
  document.querySelectorAll("[data-pro-upgrade]").forEach((link) => {
    link.href = STRIPE_PAYMENT_LINK;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.addEventListener("click", () => {
      link.setAttribute("aria-label", "Upgrade or unlock Hotel Easy Pass Pro (opens Stripe in a new tab)");
    }, { once: true });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", wireProUpgradeLinks, { once: true });
} else {
  wireProUpgradeLinks();
}
