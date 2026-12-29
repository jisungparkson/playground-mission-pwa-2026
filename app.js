const missions = [
  {
    id: 1,
    zone: "1구역",
    title: "줄넘기 30초",
    place: "운동장 트랙 가장자리",
    method: "줄넘기를 이용해 30초 동안 가능한 많이 뛰세요. 정해진 선 안에서 안전하게 하고, 2명이 함께 기록합니다.",
    people: 2,
    media: "영상",
    seconds: 30
  },
  {
    id: 2,
    zone: "2구역",
    title: "철봉 매달리기",
    place: "운동장 철봉 앞",
    method: "철봉을 잡고 팔을 굽히지 않은 채 최대 20초까지 매달리세요. 발이 바닥에 닿지 않게 버티고, 1명이 수행합니다.",
    people: 1,
    media: "영상",
    seconds: 20
  },
  {
    id: 3,
    zone: "3구역",
    title: "예시 그림 보고 균형 자세",
    place: "운동장 평평한 바닥",
    method: "예시 그림을 보고 한 발로 서서 팔과 눈높이를 맞춰 균형을 잡으세요. 비틀어지지 않도록 2명이 함께 도와주고 사진을 찍습니다.",
    people: 2,
    media: "사진",
    seconds: null
  }
];

const state = {
  selectedMission: null,
  performers: [],
  drawCounts: {},
  startZone: 1,
  completed: [],
  wizardStep: "guide",
  stream: null,
  recorder: null,
  chunks: [],
  capturedBlob: null,
  timerId: null,
  timerStart: 0,
  timerDuration: 0
};

const el = {
  teamName: document.querySelector("#teamName"),
  memberNames: document.querySelector("#memberNames"),
  teamStatus: document.querySelector("#teamStatus"),
  missionGrid: document.querySelector("#missionGrid"),
  missionView: document.querySelector("#missionView"),
  studentView: document.querySelector("#studentView"),
  teacherView: document.querySelector("#teacherView"),
  drawModal: document.querySelector("#drawModal"),
  drawName: document.querySelector("#drawName"),
  drawCount: document.querySelector("#drawCount"),
  confirmModal: document.querySelector("#confirmModal"),
  performerList: document.querySelector("#performerList"),
  cameraPreview: document.querySelector("#cameraPreview"),
  photoPreview: document.querySelector("#photoPreview"),
  emptyPreview: document.querySelector("#emptyPreview"),
  captureActions: document.querySelector("#captureActions"),
  timer: document.querySelector("#timer"),
  toast: document.querySelector("#toast")
};

function getMembers() {
  return el.memberNames.value
    .split(/[,，\n]/)
    .map(name => name.trim())
    .filter(Boolean);
}

function updateTeamStatus() {
  const team = el.teamName.value.trim();
  const members = getMembers();
  if (!el.teamStatus) return;
  el.teamStatus.textContent = team
    ? `${team} · ${members.length ? `${members.length}명` : "모둠원 입력 필요"}`
    : "모둠 이름과 모둠원 이름을 입력하세요";
}

function renderMissions() {
  el.missionGrid.innerHTML = missions.map(mission => `
    <button class="mission-card" type="button" data-mission="${mission.id}">
      <div class="mission-tags">
        <span>${mission.people}명</span>
        <span>${mission.media}</span>
      </div>
      <span class="zone-number">${mission.zone}</span>
      <h2>${mission.title}</h2>
      <p>${mission.place}</p>
      <span class="card-arrow">→</span>
    </button>
  `).join("");
}

function openMission(id) {
  const mission = missions.find(item => item.id === Number(id));
  if (!mission) return;
  state.selectedMission = mission;
  state.performers = [];
  stopCamera();
  resetCapture();
  document.querySelector("#missionZone").textContent = `${mission.zone} · ZONE ${mission.id}`;
  document.querySelector("#missionTitle").textContent = mission.title;
  document.querySelector("#missionPeople").textContent = `${mission.people}명 수행`;
  document.querySelector("#missionMedia").textContent = `${mission.media} 기록`;
  document.querySelector("#missionPlace").textContent = mission.place;
  document.querySelector("#missionMethod").textContent = mission.method;
  document.querySelector("#balanceExample").hidden = mission.id !== 3;
  el.performerList.className = "performer-list empty";
  el.performerList.textContent = "아직 뽑기 전이에요";
  document.querySelector("#previewIcon").textContent = mission.media === "사진" ? "📷" : "🎥";
  document.querySelector("#previewText").textContent = mission.media === "사진"
    ? "사진을 찍거나 파일을 선택하세요"
    : "녹화하거나 파일을 선택하세요";
  document.querySelector("#cameraButton").textContent = mission.media === "사진" ? "카메라로 사진 찍기" : "카메라로 녹화";
  document.querySelector("#stopButton").textContent = mission.media === "사진" ? "사진 찍기" : "녹화 종료";
  showWizardStep("guide");
  setView("mission");
}

function setView(view) {
  document.querySelectorAll(".view").forEach(section => section.classList.remove("active"));
  document.querySelector(`#${view}View`).classList.add("active");
  const teacherButton = document.querySelector("#teacherButton");
  if (teacherButton) teacherButton.textContent = view === "teacher" ? "학생 화면으로" : "선생님 화면";
  if (view === "teacher") {
    loadRecords();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showWizardStep(step) {
  state.wizardStep = step;
  document.querySelectorAll(".wizard-step").forEach(section => {
    section.hidden = section.dataset.step !== step;
  });
  updateProgressDots();
  persistProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function getSequence() {
  const start = state.startZone;
  return [start, start % 3 + 1, (start + 1) % 3 + 1];
}

function getCurrentMission() {
  const sequence = getSequence();
  return sequence.map(id => missions.find(mission => mission.id === id))
    .find(mission => !state.completed.includes(mission.id)) || null;
}

function updateProgressDots() {
  const dots = document.querySelector("#progressDots");
  const sequence = getSequence();
  dots.innerHTML = sequence.map((id, index) => {
    const mission = missions.find(item => item.id === id);
    const done = state.completed.includes(id);
    const current = mission === state.selectedMission;
    return `<span class="${done ? "done" : ""} ${current ? "current" : ""}">${done ? "✓" : index + 1}</span>`;
  }).join("");
}

function persistProgress() {
  try {
    localStorage.setItem("student-mission-progress", JSON.stringify({
      teamName: el.teamName.value,
      memberNames: el.memberNames.value,
      startZone: state.startZone,
      completed: state.completed,
      selectedMissionId: state.selectedMission?.id || null,
      wizardStep: state.wizardStep
    }));
  } catch (_) {}
}

function restoreProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("student-mission-progress") || "null");
    if (!saved) return;
    el.teamName.value = saved.teamName || "";
    el.memberNames.value = saved.memberNames || "";
    state.startZone = saved.startZone || 1;
    state.completed = Array.isArray(saved.completed) ? saved.completed : [];
    const startRadio = document.querySelector(`input[name="startZone"][value="${state.startZone}"]`);
    if (startRadio) startRadio.checked = true;
    updateTeamStatus();
  } catch (_) {}
}

function weightedPick(members, missionId) {
  const missionKey = String(missionId);
  const counts = state.drawCounts[missionKey] || {};
  const minCount = Math.min(...members.map(name => counts[name] || 0));
  const pool = members.filter(name => (counts[name] || 0) === minCount);
  const index = Math.floor(Math.random() * pool.length);
  return pool[index];
}

async function drawPerformers() {
  if (!state.selectedMission) return;
  if (state.performers.length) {
    showToast("이 미션은 이미 수행자를 뽑았습니다");
    return;
  }
  const members = getMembers();
  if (members.length < state.selectedMission.people) {
    showToast(`모둠원이 ${state.selectedMission.people}명 이상 필요합니다`);
    return;
  }

  el.drawModal.hidden = false;
  el.drawCount.textContent = `필요한 수행자 ${state.selectedMission.people}명`;
  const selected = [];
  for (let i = 0; i < state.selectedMission.people; i++) {
    await animatePick(members.filter(name => !selected.includes(name)));
    let picked = weightedPick(members.filter(name => !selected.includes(name)), state.selectedMission.id);
    selected.push(picked);
  }
  state.performers = selected;
  el.drawModal.hidden = true;
  el.performerList.className = "performer-list";
  el.performerList.innerHTML = selected.map(name => `<span class="performer-chip">${escapeHtml(name)}</span>`).join("");
  document.querySelector("#toRecordButton").disabled = false;

  const missionKey = String(state.selectedMission.id);
  state.drawCounts[missionKey] ||= {};
  selected.forEach(name => {
    state.drawCounts[missionKey][name] = (state.drawCounts[missionKey][name] || 0) + 1;
  });
  persistDrawCounts();
  showToast(`${selected.join(", ")} 선택 완료`);
}

function animatePick(pool) {
  return new Promise(resolve => {
    let step = 0;
    const totalSteps = 24;
    function tick() {
      el.drawName.textContent = pool[Math.floor(Math.random() * pool.length)];
      step++;
      if (step >= totalSteps) {
        el.drawName.textContent = pool[0];
        setTimeout(resolve, 260);
        return;
      }
      const delay = 35 + Math.pow(step / totalSteps, 2) * 210;
      setTimeout(tick, delay);
    }
    tick();
  });
}

async function startCamera() {
  if (!state.performers.length) {
    showToast("먼저 수행자를 뽑아 주세요");
    return;
  }
  resetCapture();
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("이 브라우저에서는 카메라를 사용할 수 없습니다");
    document.querySelector("#mediaFile").click();
    return;
  }
  try {
    const isVideo = state.selectedMission.media === "영상";
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: isVideo
    });
    el.cameraPreview.srcObject = state.stream;
    el.cameraPreview.hidden = false;
    el.emptyPreview.hidden = true;
    el.captureActions.hidden = false;

    if (isVideo) {
      startVideoRecording();
    } else {
      await el.cameraPreview.play();
      await new Promise(resolve => setTimeout(resolve, 250));
      capturePhoto();
    }
  } catch (error) {
    showToast("카메라 권한을 허용해 주세요");
  }
}

function capturePhoto() {
  if (!state.stream) return;
  const canvas = document.createElement("canvas");
  const video = el.cameraPreview;
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(blob => {
    state.capturedBlob = blob;
    el.cameraPreview.hidden = true;
    el.photoPreview.src = URL.createObjectURL(blob);
    el.photoPreview.hidden = false;
    stopCamera();
  }, "image/jpeg", .92);
}

function startVideoRecording() {
  state.chunks = [];
  if (typeof MediaRecorder === "undefined") {
    showToast("이 브라우저에서는 영상 녹화를 사용할 수 없습니다");
    stopCamera();
    return;
  }
  const options = { mimeType: "video/webm" };
  if (typeof MediaRecorder.isTypeSupported !== "function" || !MediaRecorder.isTypeSupported(options.mimeType)) {
    delete options.mimeType;
  }
  state.recorder = new MediaRecorder(state.stream, options);
  state.recorder.ondataavailable = event => {
    if (event.data.size) state.chunks.push(event.data);
  };
  state.recorder.onstop = () => {
    const type = state.recorder.mimeType || "video/webm";
    state.capturedBlob = new Blob(state.chunks, { type });
    stopTimer();
    el.cameraPreview.hidden = false;
    el.cameraPreview.muted = false;
    el.cameraPreview.srcObject = null;
    el.cameraPreview.src = URL.createObjectURL(state.capturedBlob);
    el.cameraPreview.controls = true;
    stopCamera();
  };
  state.recorder.start();
  state.captureStarted = true;
  startTimer(state.selectedMission.seconds);
  document.querySelector("#stopButton").textContent = "녹화 종료";
}

function stopRecording() {
  if (state.selectedMission.media === "사진") {
    capturePhoto();
  } else if (state.recorder && state.recorder.state !== "inactive") {
    state.recorder.stop();
  }
}

function startTimer(seconds) {
  state.timerDuration = seconds * 1000;
  state.timerStart = performance.now();
  el.timer.hidden = false;
  el.timer.classList.add("running");
  updateTimer();
}

function updateTimer() {
  if (!state.timerDuration) return;
  const elapsed = performance.now() - state.timerStart;
  const remaining = Math.max(0, state.timerDuration - elapsed);
  el.timer.textContent = formatTime(remaining);
  if (remaining <= 0) {
    stopRecording();
    return;
  }
  state.timerId = requestAnimationFrame(updateTimer);
}

function stopTimer() {
  if (state.timerId) cancelAnimationFrame(state.timerId);
  state.timerId = null;
  state.timerDuration = 0;
  el.timer.classList.remove("running");
}

function formatTime(ms) {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  const tenth = tenths % 10;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenth}`;
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach(track => track.stop());
  }
  state.stream = null;
  el.cameraPreview.srcObject = null;
}

function resetCapture() {
  stopTimer();
  if (state.recorder && state.recorder.state !== "inactive") {
    state.recorder.stop();
  }
  state.recorder = null;
  state.capturedBlob = null;
  el.cameraPreview.controls = false;
  el.cameraPreview.hidden = true;
  el.cameraPreview.removeAttribute("src");
  el.photoPreview.hidden = true;
  el.photoPreview.removeAttribute("src");
  el.emptyPreview.hidden = false;
  el.captureActions.hidden = true;
  el.timer.hidden = true;
  el.timer.textContent = "00:00.0";
}

function handleFile(event) {
  if (!state.performers.length) {
    showToast("먼저 수행자를 뽑아 주세요");
    event.target.value = "";
    return;
  }
  const file = event.target.files[0];
  if (!file) return;
  const expected = state.selectedMission.media === "사진" ? "image/" : "video/";
  if (!file.type.startsWith(expected)) {
    showToast(state.selectedMission.media === "사진" ? "사진 파일을 선택해 주세요" : "영상 파일을 선택해 주세요");
    event.target.value = "";
    return;
  }
  state.capturedBlob = file;
  el.emptyPreview.hidden = true;
  el.captureActions.hidden = false;
  el.captureActions.querySelector("#retakeButton").hidden = false;
  el.captureActions.querySelector("#saveButton").hidden = false;
  el.captureActions.querySelector("#stopButton").hidden = true;
  if (file.type.startsWith("image/")) {
    el.photoPreview.src = URL.createObjectURL(file);
    el.photoPreview.hidden = false;
  } else {
    el.cameraPreview.src = URL.createObjectURL(file);
    el.cameraPreview.controls = true;
    el.cameraPreview.muted = false;
    el.cameraPreview.hidden = false;
  }
  showToast("파일을 선택했습니다");
}

let dbPromise;
function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open("playground-missions", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("records")) {
          db.createObjectStore("records", { keyPath: "id", autoIncrement: true });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

async function saveRecord() {
  if (!state.capturedBlob) {
    showToast("먼저 사진이나 영상을 찍거나 선택하세요");
    return;
  }
  if (!state.performers.length) {
    showToast("먼저 수행자를 뽑아 주세요");
    return;
  }
  const record = {
    missionId: state.selectedMission.id,
    missionName: state.selectedMission.title,
    zone: state.selectedMission.zone,
    teamName: el.teamName.value.trim(),
    performers: [...state.performers],
    mediaType: state.capturedBlob.type,
    blob: state.capturedBlob,
    createdAt: new Date().toISOString()
  };
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("records", "readwrite");
      tx.objectStore("records").add(record);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    showToast("기록을 저장했습니다");
    if (!state.completed.includes(state.selectedMission.id)) {
      state.completed.push(state.selectedMission.id);
    }
    resetCapture();
    persistProgress();
    const nextMission = getCurrentMission();
    if (nextMission) {
      document.querySelector("#completeTitle").textContent = `${state.selectedMission.zone} 미션 완료!`;
      document.querySelector("#nextMissionInfo").innerHTML =
        `<span>${nextMission.zone}</span><strong>${escapeHtml(nextMission.place)}</strong><small>${escapeHtml(nextMission.title)}</small>`;
      document.querySelector("#nextMissionButton").textContent = "다음 미션 시작";
      document.querySelector("#nextMissionButton").dataset.mission = nextMission.id;
    } else {
      document.querySelector("#completeTitle").textContent = "세 미션을 모두 완료했어요!";
      document.querySelector("#nextMissionInfo").innerHTML =
        `<span>모두 완료</span><strong>${escapeHtml(el.teamName.value.trim())} 모둠</strong><small>기록을 선생님께 보여주세요</small>`;
      document.querySelector("#nextMissionButton").textContent = "선생님께 보여드리기";
      document.querySelector("#nextMissionButton").dataset.finished = "true";
    }
    showWizardStep("complete");
  } catch (error) {
    showToast("저장에 실패했습니다");
  }
}

async function getRecords() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readonly");
    const request = tx.objectStore("records").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadRecords() {
  const records = await getRecords();
  records.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const summary = document.querySelector("#recordSummary");
  summary.innerHTML = missions.map(mission => {
    const count = records.filter(record => record.missionId === mission.id).length;
    return `<span class="summary-chip">${mission.zone} ${count}개</span>`;
  }).join("");

  const grid = document.querySelector("#recordsGrid");
  if (!records.length) {
    grid.innerHTML = `<div class="empty-records">아직 저장된 기록이 없습니다.</div>`;
    return;
  }
  grid.innerHTML = records.map(record => {
    const url = URL.createObjectURL(record.blob);
    const media = record.mediaType?.startsWith("video/")
      ? `<video class="media" src="${url}" controls playsinline></video>`
      : `<img class="media" src="${url}" alt="${escapeHtml(record.teamName)} 사진" />`;
    const date = new Date(record.createdAt);
    const dateText = `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`;
    return `
      <article class="record-item">
        ${media}
        <div class="record-info">
          <h3>${escapeHtml(record.zone)} · ${escapeHtml(record.missionName)}</h3>
          <p><strong>${escapeHtml(record.teamName)}</strong></p>
          <p>수행자: ${record.performers.map(escapeHtml).join(", ")}</p>
          <p>${dateText}</p>
          <a class="secondary-button download-button" href="${url}" download="${escapeHtml(record.teamName)}-${record.zone}-${record.id}.${record.mediaType?.startsWith("video/") ? "webm" : "jpg"}" style="display:grid;place-items:center;text-decoration:none;">다운로드</a>
        </div>
      </article>
    `;
  }).join("");
}

async function clearRecords() {
  const db = await openDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readwrite");
    tx.objectStore("records").clear();
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  el.confirmModal.hidden = true;
  state.completed = [];
  state.selectedMission = null;
  state.performers = [];
  localStorage.removeItem("student-mission-progress");
  await loadRecords();
  showToast("모든 기록을 지웠습니다");
}

function persistDrawCounts() {
  try {
    localStorage.setItem("mission-draw-counts", JSON.stringify(state.drawCounts));
  } catch (_) {}
}

function restoreDrawCounts() {
  try {
    state.drawCounts = JSON.parse(localStorage.getItem("mission-draw-counts") || "{}");
  } catch (_) {
    state.drawCounts = {};
  }
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => el.toast.classList.remove("show"), 2200);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

document.querySelector("#homeButton").addEventListener("click", () => setView("student"));
el.teamName.addEventListener("input", () => { updateTeamStatus(); persistProgress(); });
el.memberNames.addEventListener("input", () => { updateTeamStatus(); persistProgress(); });
document.querySelectorAll('input[name="startZone"]').forEach(radio => {
  radio.addEventListener("change", () => {
    state.startZone = Number(radio.value);
    persistProgress();
  });
});
document.querySelector("#startMissionButton").addEventListener("click", () => {
  if (!el.teamName.value.trim()) {
    showToast("모둠 이름을 입력하세요");
    el.teamName.focus();
    return;
  }
  if (getMembers().length === 0) {
    showToast("모둠원 이름을 입력하세요");
    el.memberNames.focus();
    return;
  }
  const current = getCurrentMission();
  if (!current) {
    showWizardStep("complete");
    document.querySelector("#completeTitle").textContent = "세 미션을 모두 완료했어요!";
    document.querySelector("#nextMissionButton").textContent = "선생님께 보여드리기";
    document.querySelector("#nextMissionButton").dataset.finished = "true";
    setView("mission");
    return;
  }
  openMission(current.id);
});
document.querySelector("#toDrawButton").addEventListener("click", () => showWizardStep("draw"));
document.querySelector("#toRecordButton").addEventListener("click", () => {
  if (state.performers.length) showWizardStep("record");
});
document.querySelector("#nextMissionButton").addEventListener("click", event => {
  if (event.currentTarget.dataset.finished === "true") {
    setView("teacher");
    return;
  }
  openMission(event.currentTarget.dataset.mission);
});
document.querySelector("#teacherButton").addEventListener("click", () => {
  const teacherIsOpen = document.querySelector("#teacherView").classList.contains("active");
  setView(teacherIsOpen ? "student" : "teacher");
  document.querySelector("#teacherButton").textContent = teacherIsOpen ? "선생님 화면" : "학생 화면으로";
});
document.querySelector("#drawButton").addEventListener("click", drawPerformers);
document.querySelector("#closeDrawModal").addEventListener("click", () => {
  el.drawModal.hidden = true;
});
document.querySelector("#cameraButton").addEventListener("click", startCamera);
document.querySelector("#fileButton").addEventListener("click", () => document.querySelector("#mediaFile").click());
document.querySelector("#mediaFile").addEventListener("change", handleFile);
document.querySelector("#stopButton").addEventListener("click", stopRecording);
document.querySelector("#retakeButton").addEventListener("click", () => {
  resetCapture();
  if (state.selectedMission.media === "영상") startCamera();
  else startCamera();
});
document.querySelector("#saveButton").addEventListener("click", saveRecord);
document.querySelector("#clearButton").addEventListener("click", () => {
  el.confirmModal.hidden = false;
});
document.querySelector("#cancelClear").addEventListener("click", () => {
  el.confirmModal.hidden = true;
});
document.querySelector("#confirmClear").addEventListener("click", clearRecords);

restoreDrawCounts();
restoreProgress();
updateTeamStatus();
if (el.teamName.value.trim() && getMembers().length) {
  const remaining = getCurrentMission();
  if (remaining) openMission(remaining.id);
  else setView("student");
}

let deferredInstallPrompt = null;
const offlineStatus = document.querySelector("#offlineStatus");
const offlineStatusText = document.querySelector("#offlineStatusText");
const installGuide = document.querySelector("#installGuide");
const installGuideSteps = document.querySelector("#installGuideSteps");
const installAppButton = document.querySelector("#installAppButton");

function setOfflineStatus() {
  offlineStatus.hidden = false;
  if (navigator.onLine) {
    offlineStatus.className = "offline-status";
    offlineStatusText.textContent = "오프라인 준비 중...";
  } else {
    offlineStatus.className = "offline-status offline";
    offlineStatusText.textContent = "오프라인 사용 가능";
  }
}

function buildInstallGuide() {
  const userAgent = navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);
  let steps = "";
  if (isIOS) {
    steps = "<ol><li>Safari에서 이 화면을 엽니다.</li><li>공유 버튼을 누릅니다.</li><li><strong>홈 화면에 추가</strong>를 선택한 뒤 추가를 누릅니다.</li></ol>";
  } else if (/android/.test(userAgent)) {
    steps = "<ol><li>Chrome 메뉴를 엽니다.</li><li><strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong>를 선택합니다.</li><li>앱 추가를 누르면 홈 화면에 아이콘이 생깁니다.</li></ol>";
  } else {
    steps = "<ol><li>브라우저 주소줄 오른쪽의 설치 아이콘을 선택합니다.</li><li>앱 설치 또는 설치를 누릅니다.</li><li>홈 화면 또는 바탕 화면에서 앱을 실행합니다.</li></ol>";
  }
  installGuideSteps.innerHTML = steps;
}

offlineStatus.addEventListener("click", () => {
  buildInstallGuide();
  installGuide.hidden = false;
});
document.querySelector("#closeInstallGuide").addEventListener("click", () => {
  installGuide.hidden = true;
});
installGuide.addEventListener("click", event => {
  if (event.target === installGuide) installGuide.hidden = true;
});

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installAppButton.hidden = false;
});
installAppButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installAppButton.hidden = true;
});
window.addEventListener("appinstalled", () => {
  installGuide.hidden = true;
  showToast("홈 화면에 앱을 추가했습니다");
});

window.addEventListener("online", setOfflineStatus);
window.addEventListener("offline", setOfflineStatus);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("./sw.js");
      await navigator.serviceWorker.ready;
      offlineStatus.className = "offline-status ready";
      offlineStatusText.textContent = navigator.onLine ? "오프라인 준비 완료" : "오프라인 사용 가능";
    } catch (_) {
      offlineStatus.className = "offline-status offline";
      offlineStatusText.textContent = "오프라인 준비 실패";
    }
  });
}
setOfflineStatus();
