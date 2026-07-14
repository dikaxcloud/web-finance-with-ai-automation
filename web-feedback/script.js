/* ─── CONFIG ─── */
const FORMSPREE_URL = "https://formspree.io/f/mpwlopog";

/* ─── PAGE SYSTEM ─── */
const navLinks = document.querySelectorAll(".nav-link");
const pageHome = document.getElementById("pageHome");
const pageFeedback = document.getElementById("pageFeedback");

function showPage(page) {
  pageHome.classList.toggle("active", page === "home");
  pageFeedback.classList.toggle("active", page === "feedback");
  navLinks.forEach((l) => l.classList.toggle("active", l.dataset.nav === page));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

navLinks.forEach((link) => {
  link.addEventListener("click", (e) => { e.preventDefault(); showPage(link.dataset.nav); });
});
document.getElementById("goToFeedbackBtn")?.addEventListener("click", () => showPage("feedback"));
document.getElementById("backHomeBtn")?.addEventListener("click", () => showPage("home"));

/* ─── DOM REFS ─── */
const form = document.getElementById("feedbackForm");
const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const phoneInput = document.getElementById("phone");
const categoryInput = document.getElementById("category");
const ratingInput = document.getElementById("rating");
const messageInput = document.getElementById("message");
const issuesInput = document.getElementById("issues");
const issuesDetailInput = document.getElementById("issuesDetail");
const issuesDetailGroup = document.getElementById("issuesDetailGroup");
const charCount = document.getElementById("charCount");
const starsContainer = document.getElementById("stars");
const ratingLabel = document.getElementById("ratingLabel");
const toastContainer = document.getElementById("toast");
const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");
const allSteps = document.querySelectorAll(".form-step");
const stepIndicators = document.querySelectorAll(".step");
const catBtns = document.querySelectorAll(".cat-btn");

/* ─── RATING LABELS ─── */
const ratingLabels = [
  "Klik bintang untuk memberi rating",
  "😕 Sangat kurang",
  "😐 Cukup",
  "🙂 Baik",
  "😊 Sangat baik",
  "🤩 Luar biasa!",
];

/* ─── PARTICLES ─── */
const canvas = document.getElementById("particles");
const ctx = canvas.getContext("2d");
let particles = [];
let animId;

function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

class Particle {
  constructor() { this.reset(); }
  reset() {
    this.x = Math.random() * canvas.width;
    this.y = Math.random() * canvas.height;
    this.size = Math.random() * 2 + 0.5;
    this.speedX = (Math.random() - 0.5) * 0.3;
    this.speedY = (Math.random() - 0.5) * 0.3;
    this.opacity = Math.random() * 0.5 + 0.1;
  }
  update() {
    this.x += this.speedX; this.y += this.speedY;
    if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
    if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;
  }
  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(99, 102, 241, ${this.opacity})`;
    ctx.fill();
  }
}
function initParticles(count = 80) { particles = Array.from({ length: count }, () => new Particle()); }
initParticles();
function drawConnections() {
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const dx = particles[i].x - particles[j].x;
      const dy = particles[i].y - particles[j].y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120) {
        ctx.beginPath();
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(particles[j].x, particles[j].y);
        ctx.strokeStyle = `rgba(99, 102, 241, ${0.06 * (1 - dist / 120)})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    }
  }
}
function animateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach((p) => { p.update(); p.draw(); });
  drawConnections();
  animId = requestAnimationFrame(animateParticles);
}
animateParticles();

/* ─── STEP NAVIGATION ─── */
function goToStep(step) {
  allSteps.forEach((s) => s.classList.toggle("hidden", parseInt(s.dataset.step) !== step));
  stepIndicators.forEach((s) => s.classList.toggle("active", parseInt(s.dataset.step) <= step));
  document.querySelector(".card")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* ─── CATEGORY SELECTION ─── */
catBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    catBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    categoryInput.value = btn.dataset.cat;
    categoryInput.classList.remove("error");
    document.querySelector(".input-group .error-msg")?.classList.remove("show");
  });
});

/* ─── ISSUE MULTI-SELECT ─── */
/* ─── ISSUE MULTI-SELECT ─── */
const issueBtns = document.querySelectorAll(".issue-btn");
const TIDAK_ADA = "Tidak ada";
let selectedIssues = new Set();

issueBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const val = btn.dataset.issue;

    // Klik "Tidak ada" → unselect semua yg lain, select ini
    if (val === TIDAK_ADA) {
      selectedIssues.clear();
      selectedIssues.add(TIDAK_ADA);
    } else {
      // Pilih issue lain → hapus "Tidak ada" dari set
      selectedIssues.delete(TIDAK_ADA);

      // Toggle issue ini
      if (selectedIssues.has(val)) selectedIssues.delete(val);
      else selectedIssues.add(val);

      // Kalau kosong, balikin "Tidak ada"
      if (selectedIssues.size === 0) selectedIssues.add(TIDAK_ADA);
    }

    renderIssues();
  });
});

function renderIssues() {
  issueBtns.forEach((b) => b.classList.toggle("active", selectedIssues.has(b.dataset.issue)));
  issuesInput.value = Array.from(selectedIssues).join(", ");

  // Show issues detail textarea only if issues exist (bukan "Tidak ada")
  const hasRealIssues = selectedIssues.size > 0 && !selectedIssues.has(TIDAK_ADA);
  issuesDetailGroup.classList.toggle("hidden", !hasRealIssues);
}

/* ─── STARS ─── */
starsContainer.addEventListener("click", (e) => {
  const star = e.target.closest(".star");
  if (!star) return;
  setRating(parseInt(star.dataset.val));
});
starsContainer.addEventListener("mouseover", (e) => {
  const star = e.target.closest(".star");
  if (star) highlightStars(parseInt(star.dataset.val));
});
starsContainer.addEventListener("mouseleave", () => highlightStars(parseInt(ratingInput.value)));

function setRating(val) {
  ratingInput.value = val;
  highlightStars(val);
  ratingLabel.textContent = ratingLabels[val] || ratingLabels[0];
}
function highlightStars(val) {
  document.querySelectorAll(".star").forEach((s) => s.classList.toggle("active", parseInt(s.dataset.val) <= val));
}

/* ─── CHARACTER COUNT ─── */
messageInput.addEventListener("input", () => {
  const len = messageInput.value.length;
  charCount.textContent = len;
  if (len > 950) charCount.style.color = len > 1000 ? "#ef4444" : "#f59e0b";
  else charCount.style.color = "";
});

/* ─── AUTO-RESIZE TEXTAREA ─── */
[messageInput, issuesDetailInput].forEach((el) => {
  el.addEventListener("input", () => {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 300) + "px";
  });
});

/* ─── VALIDATION ─── */
function validateStep1() {
  let valid = true;
  if (nameInput.value.trim().length < 2) { showError(nameInput, "Nama minimal 2 karakter"); valid = false; }
  else clearError(nameInput);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) { showError(emailInput, "Email tidak valid"); valid = false; }
  else clearError(emailInput);
  return valid;
}

function validateStep2() {
  let valid = true;
  if (!categoryInput.value) {
    document.querySelectorAll(".input-group .error-msg").forEach((el) => {
      if (el.closest(".input-group")?.querySelector("#category")) el.classList.add("show");
    });
    valid = false;
  } else {
    document.querySelectorAll(".input-group .error-msg").forEach((el) => {
      if (el.closest(".input-group")?.querySelector("#category")) el.classList.remove("show");
    });
  }
  if (parseInt(ratingInput.value) < 1) {
    starsContainer.style.animation = "shake 0.4s ease-in-out";
    setTimeout(() => starsContainer.style.animation = "", 400);
    toast("Harap beri rating", "error");
    valid = false;
  }
  if (messageInput.value.trim().length < 10) { showError(messageInput, "Pesan minimal 10 karakter"); valid = false; }
  else clearError(messageInput);
  return valid;
}

function showError(el, msg) {
  el.classList.add("error");
  const wrapper = el.closest(".input-group");
  if (wrapper) { const err = wrapper.querySelector(".error-msg"); if (err) { err.textContent = msg; err.classList.add("show"); } }
}
function clearError(el) {
  el.classList.remove("error");
  const wrapper = el.closest(".input-group");
  if (wrapper) { const err = wrapper.querySelector(".error-msg"); if (err) err.classList.remove("show"); }
}

/* ─── TOAST ─── */
function toast(msg, type = "info") {
  const icons = {
    success: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
    error: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
    info: '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  };
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${icons[type] || icons.info} ${msg}`;
  toastContainer.prepend(el);
  setTimeout(() => { el.classList.add("toast-out"); setTimeout(() => el.remove(), 300); }, 3500);
}

/* ─── SHAKE ANIMATION ─── */
const shakeStyle = document.createElement("style");
shakeStyle.textContent = `@keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} }`;
document.head.appendChild(shakeStyle);

/* ─── FORM NAVIGATION ─── */
document.getElementById("toStep2").addEventListener("click", () => {
  if (validateStep1()) goToStep(2);
});
document.getElementById("toStep1").addEventListener("click", () => goToStep(1));
document.getElementById("backToStep2").addEventListener("click", () => goToStep(2));

/* ─── GO TO REVIEW (STEP 3) ─── */
document.getElementById("toStep3").addEventListener("click", () => {
  if (!validateStep2()) return;

  const account = document.querySelector('input[name="account"]:checked')?.value || "Belum";
  const usage = document.querySelector('input[name="usage"]:checked')?.value || "Baru coba";
  const foundCat = Array.from(catBtns).find((b) => b.dataset.cat === categoryInput.value);
  const issuesArr = Array.from(selectedIssues).filter(Boolean);
  const issuesDisplay = issuesArr.length > 0 ? issuesArr.join(", ") : "—";

  document.getElementById("reviewName").textContent = nameInput.value.trim();
  document.getElementById("reviewEmail").textContent = emailInput.value.trim();
  document.getElementById("reviewCat").textContent = (foundCat?.dataset.icon || "") + " " + (foundCat?.textContent.trim() || categoryInput.value);
  document.getElementById("reviewRating").textContent = "⭐".repeat(parseInt(ratingInput.value));
  document.getElementById("reviewUsage").textContent = usage;
  document.getElementById("reviewIssues").textContent = issuesDisplay;
  document.getElementById("reviewIssuesDetail").textContent = issuesDetailInput.value.trim() || "—";
  document.getElementById("reviewMsg").textContent = messageInput.value.trim();

  goToStep(3);
});

/* ─── SUBMIT ─── */
submitBtn.addEventListener("click", async () => {
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="btn-spinner"></span> Mengirim...';

  const payload = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    phone: phoneInput.value.trim() || "-",
    account: document.querySelector('input[name="account"]:checked')?.value || "Belum",
    usage: document.querySelector('input[name="usage"]:checked')?.value || "Baru coba",
    issues: Array.from(selectedIssues).filter(Boolean).join(", ") || "Tidak ada",
    issues_detail: issuesDetailInput.value.trim() || "-",
    category: categoryInput.value,
    rating: parseInt(ratingInput.value),
    message: messageInput.value.trim(),
    timestamp: new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
  };

  try {
    const res = await fetch(FORMSPREE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const foundCat = Array.from(catBtns).find((b) => b.dataset.cat === categoryInput.value);
      document.getElementById("detailCat").textContent = (foundCat?.dataset.icon || "") + " " + (foundCat?.textContent.trim() || categoryInput.value);
      document.getElementById("detailRating").textContent = "⭐".repeat(parseInt(ratingInput.value));
      document.getElementById("detailUsage").textContent = payload.usage;
      document.getElementById("detailIssues").textContent = payload.issues || "Tidak ada";
      document.getElementById("detailMsg").textContent =
        messageInput.value.length > 60 ? messageInput.value.slice(0, 60) + "..." : messageInput.value;
      goToStep(4);
      toast("Feedback berhasil terkirim! 🎉", "success");
    } else {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Server responded with ${res.status}`);
    }
  } catch (err) {
    console.error("Formspree error:", err);
    toast("Gagal mengirim. Coba lagi ya.", "error");
    goToStep(3);
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `Kirim Feedback <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon-r"><path d="M22 2 11 13m11-11L7 21 2 11z"/></svg>`;
  }
});

/* ─── RESET ─── */
resetBtn.addEventListener("click", () => {
  form.reset();
  categoryInput.value = "";
  ratingInput.value = "0";
  highlightStars(0);
  ratingLabel.textContent = ratingLabels[0];
  catBtns.forEach((b) => b.classList.remove("active"));
  selectedIssues.clear();
  selectedIssues.add(TIDAK_ADA);
  renderIssues();
  charCount.textContent = "0";
  charCount.style.color = "";
  messageInput.style.height = "auto";
  issuesDetailInput.value = "";
  issuesDetailGroup.classList.add("hidden");
  document.querySelectorAll(".error, .error-msg.show").forEach((el) => el.classList.remove("error", "show"));
  goToStep(1);
});

/* ─── KEYBOARD ─── */
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    const step = parseInt(document.querySelector(".form-step:not(.hidden)")?.dataset.step);
    if (step === 1) document.getElementById("toStep2")?.click();
  }
});
