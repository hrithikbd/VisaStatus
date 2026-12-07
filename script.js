/* =========================================================
   DARK MODE CONTROLLER (DEFAULT: LIGHT)
========================================================= */
const themeToggleBtn = document.getElementById("themeToggleBtn");

function applyTheme(isDark) {
  document.body.classList.toggle("dark-mode", isDark);
  if (themeToggleBtn) {
    const icon = themeToggleBtn.querySelector("i");
    if (icon) {
      icon.className = isDark ? "fa-solid fa-sun" : "fa-solid fa-moon";
    }
  }
}

const savedTheme = localStorage.getItem("site_theme");
const isDarkMode = savedTheme === "dark";
applyTheme(isDarkMode);

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark-mode");
    localStorage.setItem("site_theme", isDark ? "dark" : "light");
    const icon = themeToggleBtn.querySelector("i");
    if (icon) {
      icon.className = isDark ? "fa-solid fa-sun" : "fa-solid fa-moon";
    }
  });
}

/* =========================================================
   API
========================================================= */
const STATUS_API = "https://visa-proxy.nordtrial374.workers.dev";
const LEAD_API = "lead_api.php";

/* =========================================================
   GLOBALS & UTILITIES
========================================================= */
let stream = null;
let facingMode = "environment";
let barcodeReader = null;
let barcodeScanControls = null;
let scanInProgress = false;
let pendingBgdCandidate = "";

const $ = s => document.querySelector(s);

const progressLabels = [
  "Session Start",
  "Visa Portal",
  "Passtrack IVAC",
  "Report Ready"
];

function escapeHtml(v = "") {
  return String(v).replace(
    /[&<>"']/g,
    m => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[m])
  );
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/* =========================================================
   DATE FORMATTER
========================================================= */
function formatRecentDate(dateString) {
  const d = dateString ? new Date(dateString) : new Date();
  if (isNaN(d.getTime())) return "";

  const day = String(d.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = String(hours).padStart(2, "0");

  return `${day} ${month} ${year} ${strHours}:${minutes} ${ampm}`;
}

/* =========================================================
   RECENT SEARCHES STORAGE
========================================================= */
function recent() {
  try {
    return JSON.parse(localStorage.getItem("visa_recent") || "[]");
  } catch {
    return [];
  }
}

function saveRecent(item) {
  let a = recent().filter(
    x => !(x.application_id === item.application_id && x.passport_no === item.passport_no)
  );

  const enrichedItem = {
    application_id: item.application_id,
    passport_no: item.passport_no,
    applicant_name: item.applicant_name || "Applicant",
    status: item.status || "Processed & Printed",
    status_type: item.status_type || "processed",
    timestamp: item.timestamp || new Date().toISOString()
  };

  a.unshift(enrichedItem);
  localStorage.setItem("visa_recent", JSON.stringify(a.slice(0, 10)));
}

/* =========================================================
   RENDER RECENT SEARCHES
========================================================= */
function renderRecent() {
  const box = $("#recentDropdown");
  const a = recent();

  if (!a.length) {
    box.innerHTML = `
      <div class="recent-header">
        <div class="recent-header-title">
          <i class="fa-regular fa-clock"></i>
          <span>Recent Searches</span>
        </div>
      </div>
      <div style="padding:14px;font-size:12px;color:var(--muted);text-align:center;">
        No previous searches found
      </div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="recent-header">
      <div class="recent-header-title">
        <i class="fa-regular fa-clock"></i>
        <span>Recent Searches</span>
      </div>
      <span class="recent-view-all" id="clearAllRecentBtn">Clear All</span>
    </div>
    ${a.map((x, i) => {
      const statusClass = x.status_type || "processed";
      const displayDate = formatRecentDate(x.timestamp);

      return `
        <div class="recent-item" data-i="${i}">
          <div class="recent-left-block">
            ${x.applicant_name && x.applicant_name !== "Applicant" ? `<div class="recent-applicant-name">${escapeHtml(x.applicant_name)}</div>` : ""}
            <div class="recent-bgd">${escapeHtml(x.application_id)}</div>
            <div class="recent-passport">${escapeHtml(x.passport_no)}</div>
          </div>

          <div class="recent-right-block">
            <div class="recent-time-col">${displayDate}</div>
            <div class="recent-status-col ${statusClass}">
              ${escapeHtml(x.status || "Processed & Printed")}
            </div>
          </div>

          <div class="recent-actions">
            <i class="fa-solid fa-chevron-right recent-arrow"></i>
            <button class="recent-delete-btn" data-del="${i}" title="Remove entry">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
      `;
    }).join("")}
  `;

  box.querySelectorAll(".recent-item").forEach(el => {
    el.addEventListener("click", e => {
      if (e.target.closest(".recent-delete-btn")) return;
      const x = a[+el.dataset.i];
      $("#applicationId").value = x.application_id;
      $("#passportNo").value = x.passport_no;
      box.classList.remove("show");
    });
  });

  box.querySelectorAll(".recent-delete-btn").forEach(b => {
    b.addEventListener("click", e => {
      e.stopPropagation();
      a.splice(+b.dataset.del, 1);
      localStorage.setItem("visa_recent", JSON.stringify(a));
      renderRecent();
    });
  });

  const clearAllBtn = $("#clearAllRecentBtn");
  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", e => {
      e.stopPropagation();
      localStorage.removeItem("visa_recent");
      renderRecent();
    });
  }
}

/* =========================================================
   INPUT TOGGLES & LISTENERS
========================================================= */
function toggleField(id, btn) {
  const input = $("#" + id);
  const icon = btn.querySelector("i");
  input.type = input.type === "password" ? "text" : "password";
  icon.className = input.type === "password" ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
}

$("#toggleAppId").onclick = () => toggleField("applicationId", $("#toggleAppId"));
$("#togglePassport").onclick = () => toggleField("passportNo", $("#togglePassport"));

$("#applicationId").addEventListener("focus", () => {
  renderRecent();
  $("#recentDropdown").classList.add("show");
});

document.addEventListener("click", e => {
  if (!e.target.closest(".field")) {
    $("#recentDropdown").classList.remove("show");
  }
});

/* =========================================================
   RETRO PROGRESS ENGINE
========================================================= */
let progressTimer = null;
let progressValue = 0;

function updateProgressUI() {
  $("#progressBar").style.width = progressValue + "%";
  $("#progressText").innerHTML = `<span class="progress-percent">${Math.floor(progressValue)}%</span>`;

  const idx =
    progressValue < 25 ? 0 :
    progressValue < 55 ? 1 :
    progressValue < 85 ? 2 : 3;

  document.querySelectorAll(".stepper-item").forEach((el, n) => {
    el.classList.toggle("done", n < idx);
    el.classList.toggle("active", n === idx);
  });
}

function progressStart() {
  $("#progressPanel").hidden = false;
  $("#results").hidden = true;
  progressValue = 1;

  $("#progressSteps").innerHTML = progressLabels.map((label, i) => `
    <div class="stepper-item" id="step${i}">
      <div class="stepper-circle">
        <i class="fa-solid ${i === 0 ? 'fa-bolt' : i === 1 ? 'fa-globe' : i === 2 ? 'fa-truck-fast' : 'fa-check'}"></i>
      </div>
      <div class="stepper-title">${label}</div>
    </div>
  `).join("");

  updateProgressUI();
  clearInterval(progressTimer);

  progressTimer = setInterval(() => {
    if (progressValue < 70) {
      progressValue += Math.max(.7, (70 - progressValue) * .055);
    } else if (progressValue < 85) {
      progressValue += .45;
    } else if (progressValue < 99) {
      progressValue += .08;
    }
    updateProgressUI();
  }, 90);
}

function progressDone() {
  clearInterval(progressTimer);
  progressValue = 100;
  updateProgressUI();

  document.querySelectorAll(".stepper-item").forEach(x => {
    x.classList.remove("active");
    x.classList.add("done");
  });

  $("#progressText").innerHTML = '<span class="progress-percent">100%</span> • Data fully loaded';

  setTimeout(() => {
    $("#progressPanel").hidden = true;
  }, 850);
}

/* =========================================================
   API POSTS
========================================================= */
async function postStatus(body) {
  const r = await fetch(STATUS_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify(body),
    cache: "no-store"
  });

  const raw = await r.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error("The status API returned an invalid JSON response.");
  }

  if (!r.ok) {
    throw new Error(data.message || data.error || `HTTP ${r.status}`);
  }

  if (data && data.data && typeof data.data === "object") data = data.data;
  else if (data && data.result && typeof data.result === "object") data = data.result;

  if (!data || typeof data !== "object") {
    throw new Error("Empty status response received from the API.");
  }
  return data;
}

async function postLeadApi(route, body) {
  const r = await fetch(`${LEAD_API}?route=${encodeURIComponent(route)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store"
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(data.message || `HTTP ${r.status}`);
  }
  return data;
}

if (!sessionStorage.getItem("session_id")) {
  sessionStorage.setItem(
    "session_id",
    "sess_" + Math.random().toString(36).slice(2) + "_" + Date.now()
  );
}

/* =========================================================
   STATUS FORM SUBMIT
========================================================= */
$("#statusForm").addEventListener("submit", async e => {
  e.preventDefault();

  const application_id = $("#applicationId").value.trim().toUpperCase();
  const passport_no = $("#passportNo").value.trim().toUpperCase();

  if (!application_id || !passport_no) return;

  $("#submitBtn").disabled = true;
  progressStart();

  try {
    const data = await postStatus({
      application_id,
      passport_no,
      session_id: sessionStorage.getItem("session_id")
    });
    renderResults(data, application_id, passport_no);
    progressDone();
  } catch (err) {
    clearInterval(progressTimer);
    progressValue = 100;
    updateProgressUI();

    $("#progressText").innerHTML =
      '<span class="progress-percent">100%</span> • Request completed with an error';

    $("#results").hidden = false;
    $("#resultTitle").textContent = "Unable to retrieve status";
    $("#visaPill").textContent = "ERROR";
    $("#visaPill").className = "status-pill err";

    const errorEnglish = err.message || "The API request could not be completed.";
    $("#visaMessage").innerHTML =
      `<div class="status-en">${escapeHtml(errorEnglish)}</div>` +
      `<div class="status-bn">অনুরোধটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।</div>`;

    $("#passPill").textContent = "—";
    $("#deliveryTable").innerHTML = "";

    saveRecent({
      application_id,
      passport_no,
      applicant_name: "Applicant",
      status: "Not Found",
      status_type: "notfound",
      timestamp: new Date().toISOString()
    });
  } finally {
    $("#submitBtn").disabled = false;
  }
});

/* =========================================================
   PRIVACY TOGGLE
========================================================= */
let resultPrivacyHidden = false;
const resultPrivacyTargets = ["#resultTitle", "#applicantName", "#webfileNo"];

function updateResultPrivacy() {
  resultPrivacyTargets.forEach(selector => {
    const el = $(selector);
    if (el) {
      el.classList.toggle("privacy-hidden", resultPrivacyHidden);
      el.setAttribute("aria-hidden", resultPrivacyHidden ? "true" : "false");
    }
  });

  const btn = $("#toggleResultPrivacy");
  if (!btn) return;

  const icon = btn.querySelector("i");
  icon.className = resultPrivacyHidden ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
  btn.setAttribute("aria-label", resultPrivacyHidden ? "Show applicant information" : "Hide applicant information");
  btn.setAttribute("title", resultPrivacyHidden ? "Show applicant information" : "Hide applicant information");
}

$("#toggleResultPrivacy").onclick = () => {
  resultPrivacyHidden = !resultPrivacyHidden;
  updateResultPrivacy();
};

/* =========================================================
   RENDER RESULTS
========================================================= */
function renderResults(data, app, pass) {
  $("#results").hidden = false;
  $("#resultTitle").textContent = `${app} · Status Report`;

  const visa = data?.visa_portal || {};
  const p = data?.passtrack || {};
  const ok = visa.status === "success";

  $("#visaPill").textContent = ok ? "SUCCESS" : "CHECK";
  $("#visaPill").className = "status-pill " + (ok ? "" : "warn");

  const visaEnglish = String(
    visa.message ??
    visa.status_message ??
    visa.current_message ??
    ""
  ).trim() || "No visa status message returned.";

  function formatVisaStatus(text) {
    const t = String(text || "").trim();
    if (!t) {
      return {
        html: "—",
        bn: "আপনার ভিসার স্ট্যাটাস পাওয়া যায়নি। সম্ভবত আপনার পাসপোর্টের স্ট্যাটাস এখনও সার্ভারে আপডেট করা হয়নি। অনুগ্রহ করে অপেক্ষা করুন, আপডেট হয়ে গেলে দেখতে পাবেন।",
        statusClass: "",
        shortLabel: "Not Found",
        labelType: "notfound"
      };
    }

    const rules = [
      {
        pattern: /Granted\s+but\s+Not-Printed/i,
        bold: "Granted but Not-Printed",
        bn: "আপনার ভিসা অনুমোদিত হয়েছে, তবে এখনও প্রিন্ট হয়নি।",
        shortLabel: "Granted (Not Printed)",
        labelType: "processing"
      },
      {
        pattern: /Processed\s+and\s+Printed/i,
        bold: "Processed and Printed",
        bn: "আপনার ভিসা হয়েছে এবং ডেলিভারির জন্য প্রস্তুত।",
        shortLabel: "Processed & Printed",
        labelType: "processed"
      },
      {
        pattern: /\bClosed\b/i,
        bold: "Closed",
        bn: "আপনার ভিসা বাতিল হয়েছে।",
        shortLabel: "Closed / Cancelled",
        labelType: "notfound"
      },
      {
        pattern: /^Details\s+entered\s+by\s+you\s+could\s+not\s+be\s+found\.?$/i,
        bold: "Details entered by you could not be found",
        bn: "আপনার ভিসা স্ট্যাটাস এখনো সার্ভারে আপডেট করা হয়নি, অনুগ্রহ করে অপেক্ষা করুন কিছু সময়ের মধ্যে আপডেট হয়ে যাবে, অথবা আপনার অ্যাপ্লিকেশন আইডি এবং পাসপোর্ট নম্বর ঠিক আছে কি না চেক করুন।",
        shortLabel: "Not Found",
        labelType: "notfound"
      },
      {
        pattern: /^Your\s+visa\s+application\s+is\s+Under\s+Processing\.?$/i,
        bold: "Under Processing",
        bn: "আপনার ভিসার আবেদন প্রক্রিয়াধীন রয়েছে।",
        statusClass: "status-under-processing-short",
        shortLabel: "Under Processing",
        labelType: "processing"
      },
      {
        pattern: /^Your\s+visa\s+application\s+is\s+under\s+processing\.\s*Please\s+contact\s+the\s+respective\s+office\s+on\s+next\s+working\s+day\s+where\s+you\s+have\s+submitted\s+your\s+Application\.?$/i,
        bold: "under processing",
        bn: "আপনার ভিসা বাতিল হয়ে থাকতে পারে।",
        statusClass: "status-under-processing-long",
        shortLabel: "Under Processing",
        labelType: "processing"
      }
    ];

    for (const rule of rules) {
      const match = t.match(rule.pattern);
      if (!match) continue;

      let html = escapeHtml(t).replace(/\*\*/g, "").replace(/\n/g, "<br>");
      html = html.replace(
        new RegExp(escapeRegExp(rule.bold), "i"),
        matchText => `<strong>${escapeHtml(matchText)}</strong>`
      );

      return {
        html,
        bn: rule.bn,
        statusClass: rule.statusClass || "",
        shortLabel: rule.shortLabel,
        labelType: rule.labelType
      };
    }

    return {
      html: escapeHtml(t).replace(/\n/g, "<br>"),
      bn: "ভিসার স্ট্যাটাসের বিস্তারিত বার্তা উপরে দেখানো হয়েছে।",
      statusClass: "",
      shortLabel: "Status Updated",
      labelType: "processed"
    };
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const apiBengali = visa.message_bn || visa.bengali_message || visa.message_bengali || "";
  const formattedVisa = formatVisaStatus(visaEnglish);

  const finalVisaBn =
    formattedVisa.statusClass === "status-under-processing-short" ||
    formattedVisa.statusClass === "status-under-processing-long"
      ? formattedVisa.bn
      : (apiBengali.trim() || formattedVisa.bn);

  $("#visaMessage").className = `status-message bilingual-status ${formattedVisa.statusClass}`.trim();
  $("#visaMessage").innerHTML =
    `<div class="visa-status-check" aria-label="Visa status checked">
      <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
      <span>Visa Status</span>
    </div>` +
    `<div class="status-en">${formattedVisa.html}</div>` +
    `<div class="status-bn">${escapeHtml(finalVisaBn)}</div>`;

  resultPrivacyHidden = false;
  updateResultPrivacy();

  $("#applicantName").textContent = p.applicant_name || "—";
  $("#webfileNo").textContent = p.webfile_no || app;

  $("#passPill").textContent = p.status === "success" ? "SUCCESS" : "CHECK";
  $("#passPill").className = "status-pill " + (p.status === "success" ? "" : "warn");

  const table = p.table || [];
  if (table.length > 1) {
    $("#deliveryTable").innerHTML = `
      <table class="delivery-table">
        <thead>
          <tr>
            ${table[0].map(h => `<th>${escapeHtml(h)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${table.slice(1).map(row => `
            <tr>
              ${row.map((c, i) => `
                <td class="${i === 2 ? (String(c).toLowerCase() === "done" ? "done" : "pending") : ""}">
                  ${escapeHtml(c)}
                </td>
              `).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } else {
    $("#deliveryTable").innerHTML =
      '<div class="status-message">No delivery steps were returned.</div>';
  }

  $("#lastApi").textContent =
    "API: connected • " + new Date().toLocaleTimeString();

  saveRecent({
    application_id: app,
    passport_no: pass,
    applicant_name: p.applicant_name || "Applicant",
    status: formattedVisa.shortLabel || "Processed & Printed",
    status_type: formattedVisa.labelType || "processed",
    timestamp: new Date().toISOString()
  });
}

/* =========================================================
   CLEAR & NEW SEARCH
========================================================= */
$("#clearBtn").onclick = () => {
  $("#applicationId").value = "";
  $("#passportNo").value = "";
  $("#results").hidden = true;
  $("#progressPanel").hidden = true;
  $("#recentDropdown").classList.remove("show");
  $("#applicationId").focus();
};

$("#newSearchBtn").onclick = () => $("#clearBtn").click();

/* =========================================================
   SLOT LEAD SUBMISSION
========================================================= */
async function sendSlotLead(name, whatsapp) {
  return await postLeadApi("slot-lead", { name, whatsapp });
}

$("#sidebarLeadForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("#sidebarLeadName").value.trim();
  const whatsapp = $("#sidebarLeadWhatsapp").value.trim();
  const msg = $("#sidebarLeadMessage");
  const btn = $("#sidebarLeadSubmit");

  msg.className = "compact-contact-msg";

  if (!name || !whatsapp) {
    msg.textContent = "অনুগ্রহ করে নাম ও WhatsApp নম্বর দিন।";
    msg.className = "compact-contact-msg show err";
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> সংরক্ষণ…';

  try {
    await sendSlotLead(name, whatsapp);
    msg.textContent = "তথ্য সফলভাবে সংরক্ষণ করা হয়েছে। খুব শীঘ্রই আপনার সাথে যোগাযোগ করা হবে।";
    msg.className = "compact-contact-msg show ok";
    $("#sidebarLeadForm").reset();
  } catch (err) {
    msg.textContent = err.message || "তথ্য সংরক্ষণ করা যায়নি।";
    msg.className = "compact-contact-msg show err";
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-brands fa-whatsapp"></i> যোগাযোগ করুন';
  }
});

/* =========================================================
   VISITORS TRACKING
========================================================= */
async function loadDailyVisitors() {
  try {
    const r = await fetch(`${LEAD_API}?route=visitor-today`, { cache: "no-store" });
    const data = await r.json();
    if (Number.isFinite(Number(data.count))) {
      $("#dailyVisitors").textContent = Number(data.count).toLocaleString();
    }
  } catch (e) {
    $("#dailyVisitors").textContent = "—";
  }
}

function cryptoRandom() {
  if (window.crypto && crypto.getRandomValues) {
    const a = new Uint32Array(3);
    crypto.getRandomValues(a);
    return Array.from(a).map(x => x.toString(36)).join("");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getDailyVisitorId() {
  const today = new Date().toISOString().slice(0, 10);
  const key = "ivac_daily_visitor";

  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved && saved.date === today && saved.id) {
      return { id: saved.id, date: today };
    }
    const id = "visitor_" + cryptoRandom();
    localStorage.setItem(key, JSON.stringify({ date: today, id }));
    return { id, date: today };
  } catch (e) {
    return { id: "visitor_" + cryptoRandom(), date: today };
  }
}

(async function registerVisitor() {
  try {
    const visitor = getDailyVisitorId();
    const data = await postLeadApi("visitor", { session_id: visitor.id });
    if (Number.isFinite(Number(data.count))) {
      $("#dailyVisitors").textContent = Number(data.count).toLocaleString();
    }
  } catch (e) {
    await loadDailyVisitors();
  }
})();

/* =========================================================
   RESPONSIVE CONTACT CARD PLACEMENT
========================================================= */
(function setupResponsiveContact() {
  const card = document.querySelector(".compact-contact-card");
  const hero = document.querySelector(".hero-grid");
  const results = document.querySelector("#results");

  if (!card || !hero || !results) return;

  const marker = document.createComment("contact-card-original-position");
  hero.insertBefore(marker, card);

  function move() {
    if (window.innerWidth <= 900) {
      if (results.nextElementSibling !== card) {
        results.parentNode.insertBefore(card, results.nextSibling);
      }
    } else {
      if (marker.parentNode === hero && marker.nextSibling !== card) {
        hero.insertBefore(card, marker.nextSibling);
      }
    }
  }

  move();
  let timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(move, 100);
  });
})();

/* =========================================================
   CAMERA & OCR LOGIC
========================================================= */
const cameraModal = $("#cameraModal");
const cameraVideo = $("#cameraVideo");
const cameraCanvas = $("#cameraCanvas");
const receiptPreview = $("#receiptPreview");
const cameraStatus = $("#cameraStatus");
const scannerOverlay = $("#scannerOverlay");
const scannerMessage = $("#scannerMessage");
const ocrConfirm = $("#ocrConfirm");
const ocrCandidate = $("#ocrCandidate");
const ocrResultStatus = $("#ocrResultStatus");
const captureBtn = $("#captureBtn");
const switchCameraBtn = $("#switchCamera");
const confirmBtn = $("#ocrConfirmBtn");
const tryAgainBtn = $("#ocrTryAgain");

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }
  cameraVideo.srcObject = null;
}

async function startCamera() {
  stopCamera();
  scannerOverlay.classList.remove("active");
  ocrConfirm.classList.remove("show");
  receiptPreview.style.display = "none";
  cameraVideo.style.display = "block";
  cameraStatus.classList.remove("error", "success");
  cameraStatus.textContent = "Requesting camera permission...";
  captureBtn.disabled = true;

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Camera is not supported.");
    }
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });
    cameraVideo.srcObject = stream;
    await cameraVideo.play();
    cameraVideo.style.display = "block";
    receiptPreview.style.display = "none";
    cameraStatus.classList.remove("error");
    cameraStatus.textContent = "Camera ready. Hold the receipt steady and make the BGD number clear.";
    captureBtn.disabled = false;
  } catch (error) {
    console.error("Camera error:", error);
    cameraStatus.classList.add("error");
    if (error.name === "NotAllowedError") {
      cameraStatus.textContent = "Camera permission was denied. Please allow camera access in your browser settings.";
    } else if (error.name === "NotFoundError") {
      cameraStatus.textContent = "No camera was found on this device.";
    } else if (error.name === "NotReadableError") {
      cameraStatus.textContent = "The camera is already being used by another application.";
    } else {
      cameraStatus.textContent = "Unable to open the camera. Please check your browser permissions.";
    }
    captureBtn.disabled = true;
  }
}

async function openCamera() {
  pendingBgdCandidate = "";
  cameraModal.classList.add("show");
  scannerOverlay.classList.remove("active");
  ocrConfirm.classList.remove("show");
  receiptPreview.removeAttribute("src");
  await startCamera();
}

function closeCamera() {
  scanInProgress = false;
  if (barcodeScanControls) {
    try { barcodeScanControls.stop(); } catch (e) {}
    barcodeScanControls = null;
  }
  stopCamera();
  scannerOverlay.classList.remove("active");
  ocrConfirm.classList.remove("show");
  receiptPreview.removeAttribute("src");
  receiptPreview.style.display = "none";
  cameraVideo.style.display = "block";
  captureBtn.disabled = false;
  pendingBgdCandidate = "";
  cameraModal.classList.remove("show");
}

$("#scanBtn").addEventListener("click", openCamera);
$("#closeCameraModal").addEventListener("click", closeCamera);

cameraModal.addEventListener("click", e => {
  if (e.target === cameraModal) closeCamera();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && cameraModal.classList.contains("show")) closeCamera();
});

switchCameraBtn.addEventListener("click", async () => {
  if (scanInProgress) return;
  facingMode = facingMode === "environment" ? "user" : "environment";
  await startCamera();
});

captureBtn.addEventListener("click", captureReceipt);

async function captureReceipt() {
  if (!stream || !cameraVideo.videoWidth) {
    cameraStatus.classList.add("error");
    cameraStatus.textContent = "Camera is not ready yet. Please wait a moment.";
    return;
  }

  captureBtn.disabled = true;
  switchCameraBtn.disabled = true;

  try {
    const width = cameraVideo.videoWidth;
    const height = cameraVideo.videoHeight;
    cameraCanvas.width = width;
    cameraCanvas.height = height;

    const ctx = cameraCanvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(cameraVideo, 0, 0, width, height);

    const image = cameraCanvas.toDataURL("image/jpeg", .96);
    receiptPreview.src = image;
    receiptPreview.style.display = "block";
    cameraVideo.style.display = "none";

    stopCamera();

    scannerOverlay.classList.add("active");
    scannerMessage.textContent = "Scanning barcode...";
    cameraStatus.classList.remove("error", "success");
    cameraStatus.innerHTML = `
      <span class="camera-processing">
        <i class="fa-solid fa-barcode"></i>
        Scanning captured receipt...
      </span>
    `;

    scanInProgress = true;
    const barcodeResult = await scanCapturedBarcode(image);

    if (barcodeResult) {
      finishSuccessfulScan(barcodeResult, "barcode");
      return;
    }

    cameraStatus.innerHTML = `
      <span class="camera-processing">
        <i class="fa-solid fa-spinner fa-spin"></i>
        Barcode not detected. Reading BGD number...
      </span>
    `;
    scannerMessage.textContent = "Reading BGD number...";

    const ocrTexts = await runReceiptOcr(cameraCanvas);
    const candidates = ocrTexts.flatMap(extractBgdCandidates);
    const uniqueCandidates = [...new Set(candidates)];

    if (uniqueCandidates.length) {
      finishSuccessfulScan(uniqueCandidates[0], "ocr");
    } else {
      finishFailedScan();
    }
  } catch (error) {
    console.error("Receipt scanning error:", error);
    finishFailedScan("Unable to scan the receipt. Please try again.");
  } finally {
    scanInProgress = false;
    captureBtn.disabled = false;
    switchCameraBtn.disabled = false;
  }
}

async function scanCapturedBarcode(imageData) {
  const nativeResult = await scanWithNativeBarcodeDetector(imageData);
  if (nativeResult) return nativeResult;
  const zxingResult = await scanWithZXing(imageData);
  return zxingResult;
}

async function scanWithNativeBarcodeDetector(imageData) {
  if (!("BarcodeDetector" in window)) return null;
  try {
    const supported = await BarcodeDetector.getSupportedFormats();
    const wanted = ["code_128", "code_39", "code_93", "codabar", "ean_13", "ean_8", "itf", "upc_a", "upc_e", "qr_code", "data_matrix"];
    const formats = wanted.filter(f => supported.includes(f));
    if (!formats.length) return null;

    const detector = new BarcodeDetector({ formats });
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = imageData;
    });

    for (let i = 0; i < 6; i++) {
      if (!scanInProgress) return null;
      const result = await detector.detect(img);
      if (result && result.length) {
        for (const item of result) {
          if (item.rawValue) return cleanDetectedValue(item.rawValue);
        }
      }
      await delay(150);
    }
  } catch (error) {
    console.warn("Native barcode scanner failed:", error);
  }
  return null;
}

async function scanWithZXing(imageData) {
  if (typeof ZXingBrowser === "undefined") return null;
  try {
    const reader = new ZXingBrowser.BrowserMultiFormatReader();
    barcodeReader = reader;
    const result = await reader.decodeFromImageUrl(imageData);
    if (result && result.getText) {
      return cleanDetectedValue(result.getText());
    }
  } catch (error) {
    console.warn("ZXing failed:", error);
  }
  return null;
}

function cleanDetectedValue(value) {
  let text = String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  if (text.startsWith("8GD")) text = "BGD" + text.slice(3);
  if (text.startsWith("B6D")) text = "BGD" + text.slice(3);
  if (text.startsWith("BG0")) text = "BGD" + text.slice(3);
  return text;
}

async function runReceiptOcr(canvas) {
  const texts = [];
  const modes = ["normal", "contrast", "threshold"];

  for (const mode of modes) {
    if (!scanInProgress) break;
    const processed = await preprocessCanvas(canvas, mode);
    const result = await Tesseract.recognize(
      processed.toDataURL("image/jpeg", .95),
      "eng",
      {
        logger: m => {
          if (m.status === "recognizing text") {
            const pct = Math.round((m.progress || 0) * 100);
            cameraStatus.innerHTML = `
              <span class="camera-processing">
                <i class="fa-solid fa-spinner fa-spin"></i>
                Reading receipt... ${pct}%
              </span>
            `;
          }
        }
      }
    );
    texts.push(result.data.text || "");
  }
  return texts;
}

async function preprocessCanvas(sourceCanvas, mode) {
  const maxW = 2200;
  const scale = Math.min(2.2, maxW / sourceCanvas.width);
  const c = document.createElement("canvas");
  c.width = Math.round(sourceCanvas.width * scale);
  c.height = Math.round(sourceCanvas.height * scale);

  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(sourceCanvas, 0, 0, c.width, c.height);

  if (mode === "normal") return c;

  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    const gray = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]);
    let v;
    if (mode === "threshold") {
      v = gray > 155 ? 255 : 0;
    } else {
      v = Math.max(0, Math.min(255, (gray - 128) * 1.55 + 128));
    }
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function cleanOcrText(text) {
  return String(text || "")
    .toUpperCase()
    .replace(/[|]/g, "I")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ");
}

function extractBgdCandidates(text) {
  const t = cleanOcrText(text);
  const compact = t.replace(/[^A-Z0-9]/g, "");
  const candidates = [];
  const patterns = [
    /\bBGD\s*[-:]?\s*[A-Z0-9]{6,11}\b/g,
    /\b8GD\s*[-:]?\s*[A-Z0-9]{6,11}\b/g,
    /\bB6D\s*[-:]?\s*[A-Z0-9]{6,11}\b/g,
    /\bBG0\s*[-:]?\s*[A-Z0-9]{6,11}\b/g
  ];

  for (const re of patterns) {
    for (const m of t.matchAll(re)) {
      candidates.push(m[0]);
    }
  }

  const compactMatches = compact.match(/(?:BGD|8GD|B6D|BG0)[A-Z0-9]{6,11}/g) || [];
  candidates.push(...compactMatches);

  return [
    ...new Set(
      candidates.map(x => {
        x = x.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (x.startsWith("8GD") || x.startsWith("B6D") || x.startsWith("BG0")) {
          x = "BGD" + x.slice(3);
        }
        return x;
      }).filter(x => /^BGD[A-Z0-9]{6,11}$/.test(x))
    )
  ];
}

function finishSuccessfulScan(value, method) {
  scanInProgress = false;
  const cleaned = cleanDetectedValue(value);

  if (!cleaned) {
    finishFailedScan();
    return;
  }

  scannerOverlay.classList.add("success");
  scannerMessage.textContent = method === "barcode" ? "Barcode detected ✓" : "BGD number detected ✓";
  cameraStatus.classList.remove("error");
  cameraStatus.classList.add("success");
  cameraStatus.textContent = "Number detected successfully. Please confirm it below.";

  pendingBgdCandidate = cleaned;
  ocrCandidate.textContent = cleaned;
  ocrResultStatus.textContent = "Please check the number before confirming.";
  confirmBtn.disabled = false;
  ocrConfirm.classList.add("show");
}

function finishFailedScan(customMessage) {
  scanInProgress = false;
  scannerOverlay.classList.remove("active");
  cameraStatus.classList.add("error");
  cameraStatus.textContent =
    customMessage || "BGD number was not detected. Please make sure the receipt is clear and try again.";
  ocrCandidate.textContent = "Not detected";
  ocrResultStatus.textContent = "Move closer to the receipt and make sure the BGD number is visible.";
  confirmBtn.disabled = true;
  ocrConfirm.classList.add("show");
}

tryAgainBtn.addEventListener("click", async () => {
  pendingBgdCandidate = "";
  ocrConfirm.classList.remove("show");
  scannerOverlay.classList.remove("active");
  receiptPreview.removeAttribute("src");
  receiptPreview.style.display = "none";
  cameraVideo.style.display = "block";
  cameraStatus.classList.remove("error", "success");
  await startCamera();
});

confirmBtn.addEventListener("click", () => {
  const value = pendingBgdCandidate || ocrCandidate.textContent.trim();
  if (!value || value === "—" || value === "Not detected") return;

  const applicationInput = $("#applicationId");
  if (!applicationInput) {
    alert("Application ID input was not found.");
    return;
  }

  applicationInput.value = value;
  applicationInput.dispatchEvent(new Event("input", { bubbles: true }));
  applicationInput.dispatchEvent(new Event("change", { bubbles: true }));

  cameraStatus.classList.remove("error");
  cameraStatus.classList.add("success");
  cameraStatus.textContent = "Confirmed. BGD number has been entered automatically.";

  setTimeout(() => {
    closeCamera();
    applicationInput.focus();
  }, 450);
});

window.addEventListener("beforeunload", () => {
  stopCamera();
});




(function () {
    // Disable right-click
    document.addEventListener('contextmenu', function(e) {
        e.preventDefault();
    });

    // Disable common developer shortcuts
    document.addEventListener('keydown', function(e) {
        if (
            e.key === 'F12' ||
            (e.ctrlKey && e.shiftKey &&
             ['I', 'J', 'C'].includes(e.key.toUpperCase())) ||
            (e.ctrlKey && e.key.toUpperCase() === 'U')
        ) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
    }, true);
})();
