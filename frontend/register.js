// ---------------------------------------------------------------
// CONFIG
// DEMO_MODE = true  -> OTP and submit are simulated in the browser
//                      (OTP is printed in the console and an alert).
// DEMO_MODE = false -> calls your backend endpoints below.
// ---------------------------------------------------------------
const DEMO_MODE = true;
const API = {
  sendOtp: "/api/send-otp",     // POST { phone }
  verifyOtp: "/api/verify-otp", // POST { phone, otp }
  register: "/api/register",    // POST multipart/form-data
};

const form = document.getElementById("registerForm");
const roleInput = document.getElementById("role");
const tabs = document.querySelectorAll(".role-tab");
const nannyOnly = document.querySelector(".nanny-only");
const sideTitle = document.getElementById("sideTitle");
const sideText = document.getElementById("sideText");

const phone = document.getElementById("phone");
const sendOtpBtn = document.getElementById("sendOtpBtn");
const verifyOtpBtn = document.getElementById("verifyOtpBtn");
const otpBox = document.getElementById("otpBox");
const otpInput = document.getElementById("otp");
const otpHint = document.getElementById("otpHint");
const submitBtn = document.getElementById("submitBtn");
const formNote = document.getElementById("formNote");

let phoneVerified = false;
let demoOtp = null;

// ---------- Role toggle ----------
const COPY = {
  parent: {
    title: "Create your parent account",
    text: "Book verified nurses for home care, or trusted caregivers for emergency childcare, in a few taps.",
  },
  nanny: {
    title: "Join as a nurse or caregiver",
    text: "Create your profile, set your own rate and get booking requests from families near you.",
  },
};

function setRole(role) {
  roleInput.value = role;
  tabs.forEach((t) => {
    const active = t.dataset.role === role;
    t.classList.toggle("active", active);
    t.setAttribute("aria-selected", active);
  });
  nannyOnly.hidden = role !== "nanny";
  sideTitle.textContent = COPY[role].title;
  sideText.textContent = COPY[role].text;
  clearErrors();
}
tabs.forEach((t) => t.addEventListener("click", () => setRole(t.dataset.role)));

// ---------- Helpers ----------
function setError(el, msg) {
  const field = el.closest(".field");
  const err = field.querySelector(".error");
  field.classList.toggle("invalid", !!msg);
  if (err) err.textContent = msg || "";
  return !msg;
}
function clearErrors() {
  form.querySelectorAll(".field").forEach((f) => {
    f.classList.remove("invalid");
    const e = f.querySelector(".error");
    if (e) e.textContent = "";
  });
}

// ---------- Show / hide password ----------
document.querySelectorAll(".toggle-pw").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.querySelector("i").className = show ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
  });
});

// ---------- Password strength ----------
const pw = document.getElementById("password");
const bar = document.getElementById("strengthBar");
const strengthText = document.getElementById("strengthText");

pw.addEventListener("input", () => {
  const v = pw.value;
  let score = 0;
  if (v.length >= 8) score++;
  if (/[A-Za-z]/.test(v) && /\d/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v)) score++;
  if (v.length >= 12) score++;
  const levels = [
    { w: "0%", c: "#e8eef7", t: "At least 8 characters, with a letter and a number" },
    { w: "25%", c: "#d64545", t: "Weak" },
    { w: "50%", c: "#e8a317", t: "Fair" },
    { w: "75%", c: "#168fe0", t: "Good" },
    { w: "100%", c: "#0a8a5b", t: "Strong" },
  ];
  const l = v ? levels[Math.max(score, 1)] : levels[0];
  bar.style.width = l.w;
  bar.style.backgroundColor = l.c;
  strengthText.textContent = l.t;
});

// ---------- Aadhaar upload ----------
const aadhaar = document.getElementById("aadhaar");
const fileName = document.getElementById("fileName");
const MAX_MB = 5;

aadhaar.addEventListener("change", () => {
  const f = aadhaar.files[0];
  if (!f) {
    fileName.textContent = "Choose a JPG, PNG or PDF (max 5 MB)";
    return;
  }
  const okType = ["image/jpeg", "image/png", "application/pdf"].includes(f.type);
  if (!okType) {
    aadhaar.value = "";
    fileName.textContent = "Choose a JPG, PNG or PDF (max 5 MB)";
    return setError(aadhaar, "Upload a JPG, PNG or PDF file.");
  }
  if (f.size > MAX_MB * 1024 * 1024) {
    aadhaar.value = "";
    fileName.textContent = "Choose a JPG, PNG or PDF (max 5 MB)";
    return setError(aadhaar, "File is larger than 5 MB.");
  }
  setError(aadhaar, "");
  fileName.textContent = f.name;
});

// ---------- Location ----------
const locateBtn = document.getElementById("locateBtn");
locateBtn.addEventListener("click", () => {
  const city = document.getElementById("city");
  if (!navigator.geolocation) {
    return setError(city, "Your browser can't share location. Type your area instead.");
  }
  locateBtn.disabled = true;
  locateBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Locating...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      document.getElementById("latitude").value = pos.coords.latitude;
      document.getElementById("longitude").value = pos.coords.longitude;
      if (!city.value) city.value = "Current location";
      setError(city, "");
      resetLocateBtn();
    },
    () => {
      setError(city, "Location permission denied. Type your area instead.");
      resetLocateBtn();
    },
    { timeout: 10000 }
  );
});
function resetLocateBtn() {
  locateBtn.disabled = false;
  locateBtn.innerHTML = '<i class="fa-solid fa-location-crosshairs"></i> Use my location';
}

// ---------- Phone + OTP ----------
phone.addEventListener("input", () => {
  phone.value = phone.value.replace(/\D/g, "");
  if (phoneVerified) resetVerification();
});

function resetVerification() {
  phoneVerified = false;
  demoOtp = null;
  otpBox.hidden = true;
  otpInput.value = "";
  sendOtpBtn.textContent = "Send OTP";
  updateSubmitState();
}

function validPhone() {
  return /^[6-9]\d{9}$/.test(phone.value);
}

sendOtpBtn.addEventListener("click", async () => {
  if (!validPhone()) return setError(phone, "Enter a valid 10-digit mobile number.");
  setError(phone, "");
  sendOtpBtn.disabled = true;

  try {
    if (DEMO_MODE) {
      demoOtp = String(Math.floor(100000 + Math.random() * 900000));
      console.log("DEMO OTP:", demoOtp);
      alert("Demo OTP: " + demoOtp);
    } else {
      const res = await fetch(API.sendOtp, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.value }),
      });
      if (!res.ok) throw new Error();
    }
    otpBox.hidden = false;
    otpHint.className = "hint";
    otpHint.textContent = "OTP sent to +91 " + phone.value;
    otpInput.focus();
    startResendTimer();
  } catch {
    setError(phone, "Couldn't send the OTP. Try again.");
    sendOtpBtn.disabled = false;
  }
});

function startResendTimer() {
  let s = 30;
  sendOtpBtn.textContent = "Resend in " + s + "s";
  const t = setInterval(() => {
    s--;
    if (s <= 0) {
      clearInterval(t);
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = "Resend OTP";
    } else {
      sendOtpBtn.textContent = "Resend in " + s + "s";
    }
  }, 1000);
}

verifyOtpBtn.addEventListener("click", async () => {
  const code = otpInput.value.trim();
  if (!/^\d{6}$/.test(code)) {
    otpHint.className = "hint error";
    otpHint.textContent = "Enter the 6-digit code.";
    return;
  }
  let ok = false;
  try {
    if (DEMO_MODE) {
      ok = code === demoOtp;
    } else {
      const res = await fetch(API.verifyOtp, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.value, otp: code }),
      });
      ok = res.ok;
    }
  } catch {
    ok = false;
  }

  if (ok) {
    phoneVerified = true;
    otpHint.className = "hint ok";
    otpHint.innerHTML = '<i class="fa-solid fa-circle-check"></i> Phone number verified';
    verifyOtpBtn.disabled = true;
    otpInput.disabled = true;
    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = "Verified";
  } else {
    otpHint.className = "hint error";
    otpHint.textContent = "That code is incorrect. Try again.";
  }
  updateSubmitState();
});

function updateSubmitState() {
  submitBtn.disabled = !phoneVerified;
  formNote.textContent = phoneVerified ? "" : "Verify your phone number to continue.";
}

// ---------- Validation ----------
function validate() {
  const isNanny = roleInput.value === "nanny";
  const g = (id) => document.getElementById(id);
  let ok = true;

  const name = g("fullName");
  ok = setError(name, name.value.trim().length < 3 ? "Enter your full name." : "") && ok;

  const email = g("email");
  ok = setError(email, /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value) ? "" : "Enter a valid email address.") && ok;

  ok = setError(phone, validPhone() ? "" : "Enter a valid 10-digit mobile number.") && ok;

  const p = g("password");
  const strong = p.value.length >= 8 && /[A-Za-z]/.test(p.value) && /\d/.test(p.value);
  ok = setError(p, strong ? "" : "Use 8+ characters with a letter and a number.") && ok;

  const c = g("confirmPassword");
  ok = setError(c, c.value === p.value && c.value ? "" : "Passwords don't match.") && ok;

  const city = g("city");
  ok = setError(city, city.value.trim() ? "" : "Enter your area or use your location.") && ok;

  ok = setError(aadhaar, aadhaar.files.length ? "" : "Upload your Aadhaar card.") && ok;

  if (isNanny) {
    const st = g("serviceType");
    ok = setError(st, st.value ? "" : "Choose the care you offer.") && ok;
    const q = g("qualification");
    ok = setError(q, q.value.trim() ? "" : "Enter your qualification or course.") && ok;
    const col = g("college");
    ok = setError(col, col.value.trim() ? "" : "Enter your college or institute.") && ok;
    const r = g("rate");
    ok = setError(r, Number(r.value) > 0 ? "" : "Enter your hourly rate.") && ok;

    const photo = g("profilePhoto");
    ok = setError(photo, photo.files.length ? "" : "Upload a clear profile photo.") && ok;

    const langCount = form.querySelectorAll('input[name="languages"]:checked').length;
    ok = setError(g("languagesField"), langCount ? "" : "Select at least one language.") && ok;

    const dayCount = form.querySelectorAll('input[name="days"]:checked').length;
    const from = g("availFrom").value;
    const to = g("availTo").value;
    const timeOk = from && to && from < to;
    ok = setError(g("daysField"), !dayCount ? "Select the days you are available." : !timeOk ? "Set a start time that is earlier than the end time." : "") && ok;

    const en = g("emergencyName");
    ok = setError(en, en.value.trim().length >= 3 ? "" : "Enter your emergency contact's name.") && ok;
    const er = g("emergencyRelation");
    ok = setError(er, er.value.trim() ? "" : "Enter their relationship to you.") && ok;
    const ep = g("emergencyPhone");
    const epMsg = !/^[6-9]\d{9}$/.test(ep.value) ? "Enter a valid 10-digit mobile number." : ep.value === phone.value ? "Use a different number from your own." : "";
    ok = setError(ep, epMsg) && ok;
  }

  const terms = g("terms");
  ok = setError(terms, terms.checked ? "" : "Please accept the terms to continue.") && ok;

  return ok;
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!phoneVerified) return;
  if (!validate()) {
    const first = form.querySelector(".field.invalid input, .field.invalid select");
    if (first) first.focus();
    return;
  }

  // Build FormData. confirmPassword and terms have no name, so they are not sent.
  const data = new FormData(form);
  if (roleInput.value === "parent") {
    ["serviceType", "qualification", "college", "experience", "rate", "bio", "profilePhoto", "languages", "days", "availFrom", "availTo", "emergencyName", "emergencyRelation", "emergencyPhone"].forEach((k) => data.delete(k));
  }

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating account...';

  try {
    if (!DEMO_MODE) {
      const res = await fetch(API.register, { method: "POST", body: data });
      if (!res.ok) {
        const msg = (await res.json().catch(() => ({}))).message || "Registration failed.";
        throw new Error(msg);
      }
    } else {
      await new Promise((r) => setTimeout(r, 800));
      console.log("DEMO submit:", Object.fromEntries(data.entries()));
    }
    formNote.className = "form-note success";
    formNote.textContent = "Account created. Check your email for a confirmation.";
    submitBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Done';
    // setTimeout(() => (window.location.href = "login.html"), 2000);
  } catch (err) {
    formNote.className = "form-note";
    formNote.textContent = err.message || "Something went wrong. Try again.";
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create account';
  }
});


// ---------- Profile photo (nanny) ----------
const photoInput = document.getElementById("profilePhoto");
const photoPreview = document.getElementById("photoPreview");
const photoName = document.getElementById("photoName");
const PHOTO_DEFAULT = "Choose a clear face photo (JPG, PNG or WebP, max 2 MB)";

photoInput.addEventListener("change", () => {
  const f = photoInput.files[0];
  photoPreview.innerHTML = '<i class="fa-solid fa-user"></i>';
  if (!f) {
    photoName.textContent = PHOTO_DEFAULT;
    return;
  }
  const okType = ["image/jpeg", "image/png", "image/webp"].includes(f.type);
  if (!okType || f.size > 2 * 1024 * 1024) {
    photoInput.value = "";
    photoName.textContent = PHOTO_DEFAULT;
    return setError(photoInput, !okType ? "Upload a JPG, PNG or WebP image." : "Photo is larger than 2 MB.");
  }
  setError(photoInput, "");
  photoName.textContent = f.name;
  const img = document.createElement("img");
  img.alt = "Profile photo preview";
  img.src = URL.createObjectURL(f);
  img.onload = () => URL.revokeObjectURL(img.src);
  photoPreview.innerHTML = "";
  photoPreview.appendChild(img);
});

// Clear errors as people fix chips, times and emergency phone
document.querySelectorAll('input[name="languages"], input[name="days"]').forEach((c) =>
  c.addEventListener("change", () => setError(c.closest(".chips"), ""))
);
const emergencyPhone = document.getElementById("emergencyPhone");
emergencyPhone.addEventListener("input", () => {
  emergencyPhone.value = emergencyPhone.value.replace(/\D/g, "");
});

// ---------- Terms and Privacy pop-up ----------
const dlg = document.getElementById("termsDialog");
const termsBox = document.getElementById("terms");

document.querySelectorAll("[data-doc]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    dlg.showModal();
    const target = document.getElementById("doc-" + a.dataset.doc);
    if (target) target.scrollIntoView({ block: "start" });
  })
);
document.getElementById("dlgClose").addEventListener("click", () => dlg.close());
document.getElementById("dlgDecline").addEventListener("click", () => dlg.close());
document.getElementById("dlgAgree").addEventListener("click", () => {
  termsBox.checked = true;
  setError(termsBox, "");
  dlg.close();
});
// close when clicking the dark backdrop
dlg.addEventListener("click", (e) => {
  if (e.target === dlg) dlg.close();
});