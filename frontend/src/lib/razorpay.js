let loading;
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const timer = setTimeout(() => { script.remove(); reject(new Error("Payment checkout took too long to load. Please retry.")); }, 20000);
    script.onload = () => {
      clearTimeout(timer);
      if (window.Razorpay) resolve(); else { script.remove(); reject(new Error("Payment checkout is unavailable. Please retry.")); }
    };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Could not load payment checkout. Please check your connection.")); };
    document.head.appendChild(script);
  }).catch((error) => { loading = null; throw error; });
  return loading;
}
