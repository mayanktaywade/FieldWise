const localHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const localApiUrl = window.location.protocol === "file:" || localHost ? "http://localhost:8000" : "";
const apiBaseUrl = (window.CROP_API_URL || localApiUrl).replace(/\/+$/, "");
const form = document.querySelector("#forecast-form");
const predictButton = document.querySelector("#predict-button");
const buttonLabel = document.querySelector("#button-label");
const resultContent = document.querySelector("#result-content");
const toast = document.querySelector("#toast");
const modelInfoUrl = `${apiBaseUrl}/api/model-info`;
const healthUrl = `${apiBaseUrl}/api/health`;
let cropAverages = {};
let toastTimer;

const numberFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 4500);
}

function formatNumber(value) {
  return numberFormat.format(value);
}

function updateRangeOutput(inputId, outputId) {
  const input = document.querySelector(`#${inputId}`);
  const output = document.querySelector(`#${outputId}`);
  output.value = input.value;
  output.textContent = input.value;
  const progress = ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
  input.style.setProperty("--range-progress", `${progress}%`);
}

function renderResult(result, crop, soil) {
  const predicted = result.predicted_yield_q_ha;
  const average = result.crop_average_q_ha;
  const difference = result.difference_q_ha;
  const direction = result.comparison;
  const movement = direction === "above" ? "↑" : direction === "below" ? "↓" : "↔";
  const wording = direction === "at" ? "about even with" : `${formatNumber(Math.abs(difference))} q/ha ${direction} the`;
  const position = Math.max(8, Math.min(92, (predicted / Math.max(average * 1.8, 1)) * 100));

  document.querySelector("#result-crop").textContent = `${crop.toUpperCase()} · ${soil.toUpperCase()}`;
  document.querySelector("#average-label").textContent = `${formatNumber(average)} q/ha`;
  document.querySelector("#comparison-copy").textContent =
    direction === "at"
      ? "The estimate is about even with the generated crop average."
      : `The estimate is ${wording} generated ${crop.toLowerCase()} sample average.`;
  document.querySelector("#comparison-fill").style.width = `${position}%`;
  document.querySelector("#comparison-marker").style.left = `${Math.max(4, Math.min(96, (average / Math.max(average * 1.8, 1)) * 100))}%`;

  resultContent.innerHTML = `
    <div class="forecast-result">
      <span class="forecast-label">ESTIMATED YIELD</span>
      <div class="yield-number">${formatNumber(predicted)}<span>q/ha</span></div>
      <div class="result-divider"></div>
      <div class="result-comparison">
        <span class="comparison-arrow ${direction}">${movement}</span>
        <span>${direction === "at" ? "About even with" : `${formatNumber(Math.abs(difference))} q/ha ${direction} the`}<br /><strong>${crop} demo average · ${formatNumber(average)} q/ha</strong></span>
      </div>
      <span class="result-caveat">Comparison is against generated sample data only.</span>
    </div>`;
}

async function loadModelInfo() {
  try {
    const [healthResponse, infoResponse] = await Promise.all([fetch(healthUrl), fetch(modelInfoUrl)]);
    if (!healthResponse.ok || !infoResponse.ok) {
      throw new Error("The prediction service returned an error.");
    }
    const info = await infoResponse.json();
    cropAverages = info.crop_averages;
    document.querySelector("#api-status").textContent = "MODEL READY";
    document.querySelector("#record-count").textContent = info.sample_records;
    document.querySelector("#mae-value").textContent = formatNumber(info.metrics.mae);
    document.querySelector("#mae-description").textContent =
      `R² ${formatNumber(info.metrics.r2)} on ${info.metrics.test_records} held-out synthetic records.`;
    document.querySelector("#average-label").textContent = `${formatNumber(cropAverages.Wheat)} q/ha`;
  } catch (error) {
    document.querySelector("#api-status").textContent = "API OFFLINE";
    document.querySelector("#average-label").textContent = "Connect the backend";
    showToast("Could not reach the API. Start the backend or check frontend/config.js.");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  predictButton.disabled = true;
  buttonLabel.textContent = "Calculating…";
  resultContent.setAttribute("aria-busy", "true");
  const formData = new FormData(form);
  const payload = {
    crop: formData.get("crop"),
    soil_type: formData.get("soil_type"),
    rainfall_mm: Number(formData.get("rainfall_mm")),
    temperature_c: Number(formData.get("temperature_c")),
    soil_moisture_pct: Number(formData.get("soil_moisture_pct")),
  };

  try {
    const response = await fetch(`${apiBaseUrl}/api/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) {
      const message = result.detail?.[0]?.msg || result.detail || "The prediction request failed.";
      throw new Error(Array.isArray(message) ? "Please review the entered values." : message);
    }
    renderResult(result, payload.crop, payload.soil_type);
  } catch (error) {
    showToast(error.message || "Prediction failed. Check that the backend is running.");
  } finally {
    predictButton.disabled = false;
    buttonLabel.textContent = "Generate forecast";
    resultContent.removeAttribute("aria-busy");
  }
});

for (const [inputId, outputId] of [
  ["rainfall_mm", "rainfall-value"],
  ["temperature_c", "temperature-value"],
  ["soil_moisture_pct", "moisture-value"],
]) {
  const input = document.querySelector(`#${inputId}`);
  input.addEventListener("input", () => updateRangeOutput(inputId, outputId));
  updateRangeOutput(inputId, outputId);
}

document.querySelector("#crop").addEventListener("change", (event) => {
  const soil = document.querySelector("#soil_type").value;
  document.querySelector("#result-crop").textContent = `${event.target.value.toUpperCase()} · ${soil.toUpperCase()}`;
  const average = cropAverages[event.target.value];
  if (average !== undefined) {
    document.querySelector("#average-label").textContent = `${formatNumber(average)} q/ha`;
  }
});

document.querySelector("#soil_type").addEventListener("change", (event) => {
  document.querySelector("#result-crop").textContent =
    `${document.querySelector("#crop").value.toUpperCase()} · ${event.target.value.toUpperCase()}`;
});

loadModelInfo();
