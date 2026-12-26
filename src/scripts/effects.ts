/** Animaciones de la portada: aparición al hacer scroll, contadores, brillo y copiar correo. */
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;

function countUp(el: HTMLElement): void {
  const target = Number(el.dataset.count);
  const start = performance.now();
  const step = (now: number): void => {
    const progress = Math.min((now - start) / 800, 1);
    el.textContent = String(Math.round(target * (1 - (1 - progress) ** 3)));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("visible");
      if (!reducedMotion) {
        entry.target.querySelectorAll<HTMLElement>("[data-count]").forEach(countUp);
      }
      observer.unobserve(entry.target);
    }
  },
  // Aparecen un poco antes de entrar en pantalla, para no ver huecos al bajar rápido.
  { rootMargin: "0px 0px 10% 0px" },
);
document.querySelectorAll(".reveal, .stats").forEach((el) => observer.observe(el));

document.addEventListener(
  "pointermove",
  (event) => {
    const card = (event.target as Element).closest<HTMLElement>(".card");
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - box.left}px`);
    card.style.setProperty("--my", `${event.clientY - box.top}px`);
  },
  { passive: true },
);

const updateProgress = (): void => {
  const max = root.scrollHeight - window.innerHeight;
  root.style.setProperty("--scroll", String(max > 0 ? window.scrollY / max : 0));
};
window.addEventListener("scroll", updateProgress, { passive: true });
updateProgress();

const copyButton = document.querySelector<HTMLButtonElement>("#copy-email");
copyButton?.addEventListener("click", async () => {
  const email = copyButton.dataset.email ?? "";
  try {
    await navigator.clipboard.writeText(email);
    copyButton.classList.add("copied");
    window.setTimeout(() => copyButton.classList.remove("copied"), 2000);
  } catch {
    // Sin permiso de portapapeles: se abre el cliente de correo.
    window.location.href = `mailto:${email}`;
  }
});
