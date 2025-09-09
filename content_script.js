
// -----------------------------
// Voice Recognition Controller (Updated with smooth scrolling + faster/slower)
// -----------------------------

let recognition = null;
let listening = false;
let overlayVisible = false;
let elementMap = new Map();
let manualStop = false;

// Scroll settings
let scrollSpeed = 5; // pixels per frame
let scrollDirection = 0; // -1 = up, 1 = down, 0 = stop
let rafId = null;

// -----------------------------
// Smooth scrolling loop
// -----------------------------
function scrollLoop() {
  if (scrollDirection !== 0) {
    window.scrollBy(0, scrollSpeed * scrollDirection);
    rafId = requestAnimationFrame(scrollLoop);
  }
}

// -----------------------------
// Start listening
// -----------------------------
function startListening(lang = "en-US") {
  if (listening) return;
  listening = true;
  manualStop = false;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Speech recognition not supported in this browser.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = false;

  recognition.onstart = () => {
    console.log("[VoiceExt] Started listening…");
    if (overlayVisible) showOverlay();
  };

  recognition.onresult = (event) => {
    const transcript = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
    console.log("[VoiceExt] Heard:", transcript);
    handleCommand(transcript);
  };

  recognition.onerror = (e) => {
    console.error("[VoiceExt] Speech recognition error:", e.error);
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      alert("Microphone permission denied.");
    }
  };

  recognition.onend = () => {
    console.log("[VoiceExt] Stopped listening.");
    listening = false;
    hideOverlay();

    // 🔁 Restart automatically if not stopped manually
    if (!manualStop) {
      console.log("[VoiceExt] Restarting recognition…");
      recognition.start();
      listening = true;
    }
  };

  recognition.start();
}

// -----------------------------
// Stop listening
// -----------------------------
function stopListening() {
  if (recognition && listening) {
    manualStop = true;
    recognition.stop();
  }
  listening = false;
  hideOverlay();
  stopScrolling();
}

// -----------------------------
// Command Handler
// -----------------------------
function handleCommand(cmd) {
  if (cmd.includes("scroll down") || cmd === "down") {
    stopScrolling();
    scrollDirection = 1;
    rafId = requestAnimationFrame(scrollLoop);
  } else if (cmd.includes("scroll up") || cmd === "up") {
    stopScrolling();
    scrollDirection = -1;
    rafId = requestAnimationFrame(scrollLoop);
  } else if (cmd.includes("stop")) {
    stopScrolling();
  }

  // Adjust speed (synonyms supported)
  else if (cmd.includes("scroll faster") || cmd === "faster") {
    scrollSpeed = Math.min(scrollSpeed + 2, 50);
    console.log("[VoiceExt] Speed increased:", scrollSpeed);
  } else if (cmd.includes("scroll slower") || cmd === "slower") {
    scrollSpeed = Math.max(scrollSpeed - 2, 1);
    console.log("[VoiceExt] Speed decreased:", scrollSpeed);
  }

  // Typing
  else if (cmd.startsWith("type")) {
    const text = cmd.replace("type", "").trim();
    if (document.activeElement && document.activeElement.tagName === "INPUT") {
      document.activeElement.value += " " + text;
    } else {
      alert("Focus a text box before using 'type'.");
    }
  }

  // Focus element
  else if (cmd.startsWith("focus")) {
    const keyword = cmd.replace("focus", "").trim();
    focusElement(keyword);
  }

  // Click
  else if (cmd.startsWith("click")) {
    handleClickCommand(cmd);
  }
}

// -----------------------------
// Stop Scrolling
// -----------------------------
function stopScrolling() {
  scrollDirection = 0;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
}

// -----------------------------
// Click Command
// -----------------------------
function handleClickCommand(cmd) {
  const parts = cmd.split(" ");
  if (parts.length === 2 && !isNaN(parts[1])) {
    const idx = parseInt(parts[1], 10);
    const el = elementMap.get(idx);
    if (el) el.click();
  } else {
    const keyword = parts.slice(1).join(" ");
    const els = Array.from(document.querySelectorAll("button, a, input[type=button], input[type=submit]"));
    const match = els.find(el =>
      el.innerText.toLowerCase().includes(keyword) ||
      (el.value && el.value.toLowerCase().includes(keyword))
    );
    if (match) match.click();
  }
}

// -----------------------------
// Focus Command
// -----------------------------
function focusElement(keyword) {
  const els = Array.from(document.querySelectorAll("input, textarea"));
  const match = els.find(el =>
    el.placeholder?.toLowerCase().includes(keyword) ||
    el.name?.toLowerCase().includes(keyword) ||
    el.id?.toLowerCase().includes(keyword)
  );
  if (match) match.focus();
}

// -----------------------------
// Overlay Helpers
// -----------------------------
function showOverlay() {
  hideOverlay();
  elementMap.clear();
  let idx = 1;
  const els = document.querySelectorAll("button, a, input[type=button], input[type=submit]");
  els.forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const overlay = document.createElement("div");
      overlay.className = "voice-ext-overlay";
      overlay.innerText = idx;
      overlay.style.left = rect.left + rect.width / 2 + window.scrollX + "px";
      overlay.style.top = rect.top + rect.height / 2 + window.scrollY + "px";
      document.body.appendChild(overlay);
      elementMap.set(idx, el);
      idx++;
    }
  });
}

function hideOverlay() {
  document.querySelectorAll(".voice-ext-overlay").forEach(el => el.remove());
  elementMap.clear();
}

// -----------------------------
// Message listener from popup
// -----------------------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.__VOICE_EXT_CMD) return;
  const {__VOICE_EXT_CMD, payload} = msg;
  if (__VOICE_EXT_CMD === "start_listening") {
    overlayVisible = payload.overlay;
    startListening(payload.lang);
  }
  if (__VOICE_EXT_CMD === "stop_listening") {
    stopListening();
  }
});
