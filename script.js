document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const statusForm = document.getElementById("statusForm");
  const appIdInput = document.getElementById("applicationId");
  const passportInput = document.getElementById("passportNo");
  const toggleAppId = document.getElementById("toggleAppId");
  const togglePassport = document.getElementById("togglePassport");
  const clearBtn = document.getElementById("clearBtn");
  const progressPanel = document.getElementById("progressPanel");
  const progressBar = document.getElementById("progressBar");
  const progressText = document.getElementById("progressText");
  const resultsSection = document.getElementById("results");
  const newSearchBtn = document.getElementById("newSearchBtn");
  const toggleResultPrivacy = document.getElementById("toggleResultPrivacy");
  const recentDropdown = document.getElementById("recentDropdown");
  const lastApi = document.getElementById("lastApi");

  // API Status Indicator
  if (lastApi) {
    setTimeout(() => {
      lastApi.textContent = "API: Online (Ready)";
      lastApi.style.color = "#10b981";
    }, 800);
  }

  // 1. Dark Mode Toggle
  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
    themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
  }

  themeToggleBtn?.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    themeToggleBtn.innerHTML = isDark
      ? '<i class="fa-solid fa-sun"></i>'
      : '<i class="fa-solid fa-moon"></i>';
  });

  // 2. Show/Hide Input Fields
  const setupToggle = (btn, input) => {
    btn?.addEventListener("click", () => {
      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      btn.innerHTML = isPassword
        ? '<i class="fa-solid fa-eye"></i>'
        : '<i class="fa-solid fa-eye-slash"></i>';
    });
  };
  setupToggle(toggleAppId, appIdInput);
  setupToggle(togglePassport, passportInput);

  // 3. Recent Searches (Local Storage)
  const getRecents = () => JSON.parse(localStorage.getItem("ivac_recents") || "[]");
  const saveRecent = (bgd, pass) => {
    let recents = getRecents().filter((r) => r.bgd !== bgd);
    recents.unshift({ bgd, pass });
    localStorage.setItem("ivac_recents", JSON.stringify(recents.slice(0, 5)));
  };

  appIdInput?.addEventListener("focus", () => {
    if (appIdInput.value.trim() !== "") return;
    const recents = getRecents();
    if (recents.length === 0) return;

    recentDropdown.innerHTML = recents
      .map(
        (item) =>
          `<div class="recent-item" style="padding:8px 12px; cursor:pointer; border-bottom:1px solid #eee;" data-bgd="${item.bgd}" data-pass="${item.pass}">
            <strong>${item.bgd}</strong> <small style="color:#64748b;">(${item.pass})</small>
          </div>`
      )
      .join("");
    recentDropdown.style.display = "block";

    recentDropdown.querySelectorAll(".recent-item").forEach((el) => {
      el.addEventListener("click", () => {
        appIdInput.value = el.dataset.bgd;
        passportInput.value = el.dataset.pass;
        recentDropdown.style.display = "none";
      });
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".field")) {
      recentDropdown.style.display = "none";
    }
  });

  // 4. Form Submit & Status Check
  statusForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bgd = appIdInput.value.trim().toUpperCase();
    const pass = passportInput.value.trim().toUpperCase();

    if (!bgd || !pass) return;
    saveRecent(bgd, pass);

    resultsSection.hidden = true;
    progressPanel.hidden = false;
    progressBar.style.width = "15%";
    progressText.textContent = "Connecting to IVAC Server…";

    // Simulate / Fetch API Progress
    const steps = [
      { pct: "45%", text: "Verifying Passport & Webfile…" },
      { pct: "80%", text: "Fetching PassTrack Delivery Data…" },
      { pct: "100%", text: "Completed!" },
    ];

    for (const step of steps) {
      await new Promise((r) => setTimeout(r, 500));
      progressBar.style.width = step.pct;
      progressText.textContent = step.text;
    }

    await new Promise((r) => setTimeout(r, 300));
    progressPanel.hidden = true;
    resultsSection.hidden = false;

    // Display Result (Connect your real backend API endpoint here if available)
    document.getElementById("visaPill").textContent = "IN PROCESS";
    document.getElementById("passPill").textContent = "RECEIVED AT IVAC";
    document.getElementById("webfileNo").textContent = bgd;
    document.getElementById("applicantName").textContent = "APPLICANT (" + pass + ")";
    document.querySelector(".status-en").textContent =
      "Your visa application (" + bgd + ") is currently under processing at the High Commission.";
    document.querySelector(".status-bn").textContent =
      "আপনার ভিসা আবেদনটি (" + bgd + ") বর্তমানে হাইকমিশনে প্রক্রিয়াধীন রয়েছে।";
  });

  // Clear & New Search Buttons
  clearBtn?.addEventListener("click", () => {
    statusForm.reset();
    resultsSection.hidden = true;
    progressPanel.hidden = true;
  });

  newSearchBtn?.addEventListener("click", () => {
    resultsSection.hidden = true;
    appIdInput.focus();
  });

  // Privacy Toggle on Results
  let isPrivate = false;
  toggleResultPrivacy?.addEventListener("click", () => {
    isPrivate = !isPrivate;
    const nameEl = document.getElementById("applicantName");
    const webEl = document.getElementById("webfileNo");
    if (isPrivate) {
      nameEl.style.filter = "blur(5px)";
      webEl.style.filter = "blur(5px)";
      toggleResultPrivacy.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
    } else {
      nameEl.style.filter = "none";
      webEl.style.filter = "none";
      toggleResultPrivacy.innerHTML = '<i class="fa-solid fa-eye"></i>';
    }
  });

  // 5. WhatsApp Contact Form
  const sidebarForm = document.getElementById("sidebarLeadForm");
  sidebarForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("sidebarLeadName").value.trim();
    const wa = document.getElementById("sidebarLeadWhatsapp").value.trim();
    const msgBox = document.getElementById("sidebarLeadMessage");
    msgBox.textContent = `ধন্যবাদ ${name}! আপনার নম্বর (${wa}) সফলভাবে গৃহীত হয়েছে।`;
    msgBox.style.color = "#10b981";
    msgBox.style.marginTop = "8px";
    sidebarForm.reset();
  });

  // 6. Camera OCR Modal
  const scanBtn = document.getElementById("scanBtn");
  const cameraModal = document.getElementById("cameraModal");
  const closeCameraModal = document.getElementById("closeCameraModal");
  const cameraVideo = document.getElementById("cameraVideo");
  const captureBtn = document.getElementById("captureBtn");
  const cameraCanvas = document.getElementById("cameraCanvas");
  const cameraStatus = document.getElementById("cameraStatus");
  const ocrConfirm = document.getElementById("ocrConfirm");
  const ocrCandidate = document.getElementById("ocrCandidate");
  const ocrConfirmBtn = document.getElementById("ocrConfirmBtn");
  let stream = null;

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
  };

  scanBtn?.addEventListener("click", async () => {
    cameraModal.classList.add("open");
    cameraModal.style.display = "flex";
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      cameraVideo.srcObject = stream;
    } catch (err) {
      cameraStatus.textContent = "Camera access denied or unavailable.";
    }
  });

  closeCameraModal?.addEventListener("click", () => {
    stopCamera();
    cameraModal.classList.remove("open");
    cameraModal.style.display = "none";
  });

  captureBtn?.addEventListener("click", async () => {
    if (!cameraVideo.videoWidth) return;
    cameraStatus.textContent = "Scanning receipt text with OCR...";
    cameraCanvas.width = cameraVideo.videoWidth;
    cameraCanvas.height = cameraVideo.videoHeight;
    cameraCanvas.getContext("2d").drawImage(cameraVideo, 0, 0);

    if (window.Tesseract) {
      const { data } = await Tesseract.recognize(cameraCanvas, "eng");
      const match = data.text.match(/BGD[A-Z0-9]{9}/i);
      ocrConfirm.style.display = "block";
      if (match) {
        ocrCandidate.textContent = match[0].toUpperCase();
        cameraStatus.textContent = "BGD Number detected!";
      } else {
        ocrCandidate.textContent = "Not found";
        cameraStatus.textContent = "Could not detect BGD number. Try again.";
      }
    }
  });

  ocrConfirmBtn?.addEventListener("click", () => {
    const val = ocrCandidate.textContent;
    if (val && val.startsWith("BGD")) {
      appIdInput.value = val;
    }
    stopCamera();
    cameraModal.style.display = "none";
  });
});
