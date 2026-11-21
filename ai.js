// AI page: prompt -> S2 /generate -> show image -> Save -> S3 /history
const $ = (id) => document.getElementById(id);
let last = null; // last generated result

function setStatus(id, msg, isError = false) {
  const el = $(id);
  el.textContent = msg;
  el.className = isError ? "error" : "";
}

$("gen-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const prompt = $("prompt").value.trim();
  if (!prompt) return setStatus("gen-status", "Please write a prompt first.", true);

  $("gen-btn").disabled = true;
  $("result").hidden = true;
  setStatus("gen-status", "Generating your image… this can take 10–30 seconds.");
  try {
    last = await api.generate(prompt);
    $("result-img").src = `data:${last.image_mime};base64,${last.image_base64}`;
    $("result-text").textContent = last.text || "";
    $("title").value = "";
    setStatus("save-status", "");
    $("save-btn").disabled = false;
    $("result").hidden = false;
    setStatus("gen-status", "");
  } catch (err) {
    setStatus("gen-status", err.message, true);
  } finally {
    $("gen-btn").disabled = false;
  }
});

$("save-btn").addEventListener("click", async () => {
  if (!last) return;
  $("save-btn").disabled = true; // stays disabled after saving, so it can't be saved twice
  setStatus("save-status", "Saving…");
  try {
    await api.saveResult({
      prompt: last.prompt,
      text: last.text || "",
      title: $("title").value.trim(),
      image_base64: last.image_base64,
      image_mime: last.image_mime,
    });
    setStatus("save-status", "Saved! You can find it on the History page.");
  } catch (err) {
    setStatus("save-status", err.message, true);
    $("save-btn").disabled = false;
  }
});
