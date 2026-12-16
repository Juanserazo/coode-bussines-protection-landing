if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;

      target.setAttribute("data-reveal-state", "visible");
      observer.unobserve(target);
    }
  });

  for (const group of document.querySelectorAll("[data-scroll-reveal]")) {
    group.setAttribute("data-reveal-state", "pending");
    observer.observe(group);
  }
}
