"use strict";

/* =========================================================
   WOS 行軍タイミングツール Ver.3.0
   JST / UTC 切り替え対応版
========================================================= */

const STORAGE_KEY = "wos_march_timing_tool_v30";

const COORDINATE_FORMULAS = {
  castle: {
    slope: 4.279,
    intercept: 1.71,
    minimum: 10,
    errorText: "±1～3秒程度"
  },

  city: {
    slope: 2.255,
    intercept: 2.864,
    minimum: 10,
    errorText: "±1～3秒程度"
  }
};

const SNOW_LEOPARD_MULTIPLIERS = {
  0: 1,
  1: 1.15,
  2: 1.17,
  3: 1.19,
  4: 1.21,
  5: 1.23,
  6: 1.25,
  7: 1.27,
  8: 1.30
};

const $ = (id) => {
  return document.getElementById(id);
};

const currentTimeElement =
  $("currentTime");

const insertModeButton =
  $("insertModeButton");

const arrivalModeButton =
  $("arrivalModeButton");

const insertModeSection =
  $("insertModeSection");

const arrivalModeSection =
  $("arrivalModeSection");

const defenseCoordinateXInput =
  $("defenseCoordinateX");

const defenseCoordinateYInput =
  $("defenseCoordinateY");

const defenseTargetTypeSelect =
  $("defenseTargetType");

const manualMarchModeButton =
  $("manualMarchModeButton");

const coordinateMarchModeButton =
  $("coordinateMarchModeButton");

const manualMarchSettings =
  $("manualMarchSettings");

const coordinateMarchSettings =
  $("coordinateMarchSettings");

const myMarchMinutesInput =
  $("myMarchMinutes");

const myMarchSecondsInput =
  $("myMarchSeconds");

const myCoordinateXInput =
  $("myCoordinateX");

const myCoordinateYInput =
  $("myCoordinateY");

const estimatedMarchTimeElement =
  $("estimatedMarchTime");

const estimatedDistanceElement =
  $("estimatedDistance");

const estimatedErrorElement =
  $("estimatedError");

const applyEstimatedMarchButton =
  $("applyEstimatedMarchButton");

const snowLeopardActiveInput =
  $("snowLeopardActive");

const snowLeopardLevelSelect =
  $("snowLeopardLevel");

const normalMarchTimeDisplay =
  $("normalMarchTimeDisplay");

const buffedMarchTimeDisplay =
  $("buffedMarchTimeDisplay");

const insertDelayInput =
  $("insertDelay");

const tapCorrectionInput =
  $("tapCorrection");

const addRallyButton =
  $("addRallyButton");

const sortByArrivalButton =
  $("sortByArrivalButton");

const clearResultsButton =
  $("clearResultsButton");

const notificationTestButton =
  $("notificationTestButton");

const rallyCardList =
  $("rallyCardList");

const rallyCardTemplate =
  $("rallyCardTemplate");

const analyzeGapsButton =
  $("analyzeGapsButton");

const gapAnalysisResult =
  $("gapAnalysisResult");

const targetArrivalHourInput =
  $("targetArrivalHour");

const targetArrivalMinuteInput =
  $("targetArrivalMinute");

const targetArrivalSecondInput =
  $("targetArrivalSecond");

const calculateArrivalButton =
  $("calculateArrivalButton");

const arrivalTargetResult =
  $("arrivalTargetResult");

const arrivalDepartureResult =
  $("arrivalDepartureResult");

const arrivalCountdownResult =
  $("arrivalCountdownResult");

const exportDataButton =
  $("exportDataButton");

const importDataButton =
  $("importDataButton");

const resetAllDataButton =
  $("resetAllDataButton");

const importFileInput =
  $("importFileInput");

const alertOverlay =
  $("alertOverlay");

const alertRallyName =
  $("alertRallyName");

const alertTime =
  $("alertTime");

const closeAlertButton =
  $("closeAlertButton");

const jstButton =
  $("jstButton");

const utcButton =
  $("utcButton");

let displayTimezone = "JST";

let currentAppMode = "insert";

let currentMarchInputMode = "manual";

let estimatedMyNormalMarchSeconds = null;

let arrivalDepartureTimestamp = null;

let audioContext = null;

let alertIsOpen = false;


/* =========================================================
   JST / UTC切り替え
========================================================= */

function updateTimezoneToggleAppearance() {
  if (!jstButton || !utcButton) {
    return;
  }

  const jstActive =
    displayTimezone === "JST";

  jstButton.classList.toggle(
    "active",
    jstActive
  );

  utcButton.classList.toggle(
    "active",
    !jstActive
  );
}


function setDisplayTimezone(timezone) {
  displayTimezone =
    timezone === "UTC"
      ? "UTC"
      : "JST";

  updateTimezoneToggleAppearance();

  refreshAllDisplayedTimes();

  saveAllData();
}


/* =========================================================
   共通関数
========================================================= */

function parseNumber(value) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized =
    value
      .replace(",", ".")
      .trim();

  if (normalized === "") {
    return null;
  }

  const number =
    Number.parseFloat(normalized);

  return Number.isFinite(number)
    ? number
    : null;
}


function roundToTenths(value) {
  return Math.round(value * 10) / 10;
}


function pad2(value) {
  return String(value).padStart(2, "0");
}


function getDisplayDateParts(timestamp) {
  const date =
    new Date(timestamp);

  if (displayTimezone === "UTC") {
    return {
      hours:
        date.getUTCHours(),

      minutes:
        date.getUTCMinutes(),

      seconds:
        date.getUTCSeconds(),

      milliseconds:
        date.getUTCMilliseconds()
    };
  }

  return {
    hours:
      date.getHours(),

    minutes:
      date.getMinutes(),

    seconds:
      date.getSeconds(),

    milliseconds:
      date.getMilliseconds()
  };
}


function formatClock(timestamp) {
  if (!Number.isFinite(timestamp)) {
    return "--:--:--.-";
  }

  const parts =
    getDisplayDateParts(timestamp);

  const tenths =
    Math.floor(
      parts.milliseconds / 100
    );

  return (
    `${pad2(parts.hours)}:` +
    `${pad2(parts.minutes)}:` +
    `${pad2(parts.seconds)}.` +
    `${tenths}`
  );
}


function formatDuration(
  seconds,
  showTenths = true
) {
  if (!Number.isFinite(seconds)) {
    return "--分--秒";
  }

  const safeSeconds =
    Math.max(0, seconds);

  const minutes =
    Math.floor(
      safeSeconds / 60
    );

  const remainingSeconds =
    safeSeconds -
    minutes * 60;

  const secondsText =
    showTenths
      ? remainingSeconds.toFixed(1)
      : String(
          Math.round(
            remainingSeconds
          )
        );

  if (minutes > 0) {
    return (
      `${minutes}分` +
      `${secondsText}秒`
    );
  }

  return `${secondsText}秒`;
}


function formatCountdown(milliseconds) {
  if (!Number.isFinite(milliseconds)) {
    return "未計算";
  }

  const seconds =
    milliseconds / 1000;

  if (
    seconds <= 0 &&
    seconds >= -1
  ) {
    return "今です！";
  }

  if (seconds < -1) {
    const elapsed =
      Math.abs(seconds);

    if (elapsed >= 60) {
      const minutes =
        Math.floor(
          elapsed / 60
        );

      return (
        `${minutes}分` +
        `${(elapsed % 60).toFixed(1)}秒経過`
      );
    }

    return (
      `${elapsed.toFixed(1)}秒経過`
    );
  }

  if (seconds >= 60) {
    const minutes =
      Math.floor(
        seconds / 60
      );

    return (
      `${minutes}分` +
      `${(seconds % 60).toFixed(1)}秒`
    );
  }

  return `${seconds.toFixed(1)}秒`;
}


function formatSignedSeconds(seconds) {
  if (!Number.isFinite(seconds)) {
    return "--";
  }

  if (Math.abs(seconds) < 0.05) {
    return "±0.0秒";
  }

  const sign =
    seconds > 0
      ? "+"
      : "-";

  return (
    `${sign}` +
    `${Math.abs(seconds).toFixed(1)}秒`
  );
}


function getMinuteSecondValue(
  minutesInput,
  secondsInput
) {
  const minutes =
    minutesInput.value.trim() === ""
      ? 0
      : parseNumber(
          minutesInput.value
        );

  const seconds =
    secondsInput.value.trim() === ""
      ? 0
      : parseNumber(
          secondsInput.value
        );

  if (
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    minutes < 0 ||
    seconds < 0
  ) {
    return null;
  }

  return (
    Math.floor(minutes) * 60 +
    seconds
  );
}


function setMinuteSecondInputs(
  totalSeconds,
  minutesInput,
  secondsInput
) {
  if (!Number.isFinite(totalSeconds)) {
    minutesInput.value = "0";

    secondsInput.value = "";

    return;
  }

  const safeSeconds =
    Math.max(
      0,
      totalSeconds
    );

  const minutes =
    Math.floor(
      safeSeconds / 60
    );

  const seconds =
    roundToTenths(
      safeSeconds -
      minutes * 60
    );

  minutesInput.value =
    String(minutes);

  secondsInput.value =
    String(seconds);
}


function sanitizeNumericInput(input) {
  const allowNegative =
    input.id === "tapCorrection";

  let value =
    input.value.replace(",", ".");

  value =
    value.replace(
      allowNegative
        ? /[^0-9.-]/g
        : /[^0-9.]/g,
      ""
    );

  const firstDot =
    value.indexOf(".");

  if (firstDot !== -1) {
    value =
      value.slice(
        0,
        firstDot + 1
      ) +
      value
        .slice(firstDot + 1)
        .replace(/\./g, "");
  }

  if (allowNegative) {
    const negative =
      value.startsWith("-");

    value =
      value.replace(/-/g, "");

    if (negative) {
      value =
        `-${value}`;
    }
  }

  input.value = value;
}


function moveCursorToEnd(input) {
  requestAnimationFrame(() => {
    try {
      const length =
        input.value.length;

      input.setSelectionRange(
        length,
        length
      );
    } catch {
      // 未対応ブラウザでは無視
    }
  });
}


function initializeInputHelpers(
  root = document
) {
  root
    .querySelectorAll(
      ".cursor-end-input"
    )
    .forEach((input) => {
      if (
        input.dataset.cursorReady ===
        "true"
      ) {
        return;
      }

      input.dataset.cursorReady =
        "true";

      input.addEventListener(
        "focus",
        () => {
          moveCursorToEnd(input);
        }
      );

      input.addEventListener(
        "click",
        () => {
          moveCursorToEnd(input);
        }
      );
    });

  root
    .querySelectorAll(
      ".numeric-input"
    )
    .forEach((input) => {
      if (
        input.dataset.numericReady ===
        "true"
      ) {
        return;
      }

      input.dataset.numericReady =
        "true";

      input.addEventListener(
        "input",
        () => {
          sanitizeNumericInput(input);
        }
      );
    });
}


function calculateDistance(
  startX,
  startY,
  targetX,
  targetY
) {
  if (
    !Number.isFinite(startX) ||
    !Number.isFinite(startY) ||
    !Number.isFinite(targetX) ||
    !Number.isFinite(targetY)
  ) {
    return null;
  }

  return Math.hypot(
    targetX - startX,
    targetY - startY
  );
}


function estimateNormalMarchSeconds(
  distance,
  targetType
) {
  if (!Number.isFinite(distance)) {
    return null;
  }

  const formula =
    COORDINATE_FORMULAS[
      targetType === "city"
        ? "city"
        : "castle"
    ];

  return Math.round(
    Math.max(
      formula.minimum,
      distance * formula.slope +
      formula.intercept
    )
  );
}


function applySnowLeopardBuff(
  normalSeconds,
  active,
  level
) {
  if (
    !Number.isFinite(normalSeconds) ||
    normalSeconds <= 0
  ) {
    return null;
  }

  const multiplier =
    active
      ? (
          SNOW_LEOPARD_MULTIPLIERS[
            Number(level)
          ] || 1
        )
      : 1;

  return normalSeconds / multiplier;
}


function setResultMessage(
  card,
  message,
  className = ""
) {
  const element =
    card.querySelector(
      ".result-message"
    );

  element.textContent =
    message;

  element.classList.remove(
    "warning",
    "success",
    "danger"
  );

  if (className) {
    element.classList.add(
      className
    );
  }
}


function escapeHtml(text) {
  return String(text)
    .replace(
      /&/g,
      "&amp;"
    )
    .replace(
      /</g,
      "&lt;"
    )
    .replace(
      />/g,
      "&gt;"
    )
    .replace(
      /"/g,
      "&quot;"
    )
    .replace(
      /'/g,
      "&#039;"
    );
}


/* =========================================================
   表示更新
========================================================= */

function updateCurrentClock() {
  if (!currentTimeElement) {
    return;
  }

  currentTimeElement.textContent =
    formatClock(
      Date.now()
    );
}


function refreshAllDisplayedTimes() {
  updateCurrentClock();

  rallyCardList
    .querySelectorAll(
      ".rally-card"
    )
    .forEach((card) => {
      if (
        card.dataset
          .capturedTimestamp
      ) {
        displayRallyCardResult(
          card
        );
      }

      if (
        card.dataset
          .actualDeparture
      ) {
        displayAccelerationOptions(
          card
        );
      }
    });

  if (
    Number.isFinite(
      arrivalDepartureTimestamp
    )
  ) {
    arrivalDepartureResult.textContent =
      formatClock(
        arrivalDepartureTimestamp
      );
  }
}


/* =========================================================
   画面モード
========================================================= */

function setAppMode(mode) {
  currentAppMode =
    mode === "arrival"
      ? "arrival"
      : "insert";

  const insertActive =
    currentAppMode === "insert";

  insertModeButton.classList.toggle(
    "active",
    insertActive
  );

  arrivalModeButton.classList.toggle(
    "active",
    !insertActive
  );

  insertModeSection.classList.toggle(
    "hidden",
    !insertActive
  );

  arrivalModeSection.classList.toggle(
    "hidden",
    insertActive
  );

  saveAllData();
}


function setMyMarchInputMode(mode) {
  currentMarchInputMode =
    mode === "coordinate"
      ? "coordinate"
      : "manual";

  const manualActive =
    currentMarchInputMode ===
    "manual";

  manualMarchModeButton
    .classList.toggle(
      "active",
      manualActive
    );

  coordinateMarchModeButton
    .classList.toggle(
      "active",
      !manualActive
    );

  manualMarchSettings
    .classList.toggle(
      "hidden",
      !manualActive
    );

  coordinateMarchSettings
    .classList.toggle(
      "hidden",
      manualActive
    );

  updateMyEstimatedMarch();

  updateMyMarchDisplays();

  saveAllData();
}


/* =========================================================
   防衛施設と自分の行軍時間
========================================================= */

function getDefenseCoordinates() {
  const x =
    parseNumber(
      defenseCoordinateXInput.value
    );

  const y =
    parseNumber(
      defenseCoordinateYInput.value
    );

  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return null;
  }

  return {
    x,
    y
  };
}


function updateMyEstimatedMarch() {
  const defense =
    getDefenseCoordinates();

  const myX =
    parseNumber(
      myCoordinateXInput.value
    );

  const myY =
    parseNumber(
      myCoordinateYInput.value
    );

  if (
    !defense ||
    !Number.isFinite(myX) ||
    !Number.isFinite(myY)
  ) {
    estimatedMyNormalMarchSeconds =
      null;

    estimatedMarchTimeElement
      .textContent =
      "未計算";

    estimatedDistanceElement
      .textContent =
      "--";

    estimatedErrorElement
      .textContent =
      "--";

    updateMyMarchDisplays();

    return null;
  }

  const distance =
    calculateDistance(
      myX,
      myY,
      defense.x,
      defense.y
    );

  const targetType =
    defenseTargetTypeSelect.value ===
    "city"
      ? "city"
      : "castle";

  const normalSeconds =
    estimateNormalMarchSeconds(
      distance,
      targetType
    );

  estimatedMyNormalMarchSeconds =
    normalSeconds;

  estimatedMarchTimeElement
    .textContent =
    formatDuration(
      normalSeconds,
      false
    );

  estimatedDistanceElement
    .textContent =
    `${distance.toFixed(2)}マス`;

  estimatedErrorElement
    .textContent =
    COORDINATE_FORMULAS[
      targetType
    ].errorText;

  updateMyMarchDisplays();

  return normalSeconds;
}


function getMyNormalMarchSeconds() {
  if (
    currentMarchInputMode ===
    "coordinate"
  ) {
    return updateMyEstimatedMarch();
  }

  return getMinuteSecondValue(
    myMarchMinutesInput,
    myMarchSecondsInput
  );
}


function getMyEffectiveMarchSeconds() {
  return applySnowLeopardBuff(
    getMyNormalMarchSeconds(),
    snowLeopardActiveInput.checked,
    snowLeopardLevelSelect.value
  );
}


function updateMyMarchDisplays() {
  const normalSeconds =
    currentMarchInputMode ===
    "coordinate"
      ? estimatedMyNormalMarchSeconds
      : getMinuteSecondValue(
          myMarchMinutesInput,
          myMarchSecondsInput
        );

  if (
    !Number.isFinite(normalSeconds) ||
    normalSeconds <= 0
  ) {
    normalMarchTimeDisplay
      .textContent =
      "--分--秒";

    buffedMarchTimeDisplay
      .textContent =
      "--分--秒";

    return;
  }

  normalMarchTimeDisplay
    .textContent =
    formatDuration(
      normalSeconds
    );

  buffedMarchTimeDisplay
    .textContent =
    formatDuration(
      applySnowLeopardBuff(
        normalSeconds,
        snowLeopardActiveInput.checked,
        snowLeopardLevelSelect.value
      )
    );
}


function updateMySnowLeopardControls() {
  snowLeopardLevelSelect.disabled =
    !snowLeopardActiveInput.checked;

  if (
    snowLeopardActiveInput.checked &&
    snowLeopardLevelSelect.value ===
    "0"
  ) {
    snowLeopardLevelSelect.value =
      "1";
  }

  updateMyMarchDisplays();

  saveAllData();
}


/* =========================================================
   通知
========================================================= */

function prepareAudio() {
  const AudioContextClass =
    window.AudioContext ||
    window.webkitAudioContext;

  if (!AudioContextClass) {
    return;
  }

  if (!audioContext) {
    audioContext =
      new AudioContextClass();
  }

  if (
    audioContext.state ===
    "suspended"
  ) {
    audioContext
      .resume()
      .catch(() => {
        // 音声が使えなくても続行
      });
  }
}


function playNotificationSound() {
  prepareAudio();

  if (!audioContext) {
    return;
  }

  [
    880,
    1175,
    880
  ].forEach(
    (frequency, index) => {
      const oscillator =
        audioContext
          .createOscillator();

      const gain =
        audioContext
          .createGain();

      const start =
        audioContext.currentTime +
        index * 0.22;

      const end =
        start + 0.16;

      oscillator.frequency
        .setValueAtTime(
          frequency,
          start
        );

      gain.gain
        .setValueAtTime(
          0.0001,
          start
        );

      gain.gain
        .exponentialRampToValueAtTime(
          0.35,
          start + 0.02
        );

      gain.gain
        .exponentialRampToValueAtTime(
          0.0001,
          end
        );

      oscillator.connect(
        gain
      );

      gain.connect(
        audioContext.destination
      );

      oscillator.start(
        start
      );

      oscillator.stop(
        end + 0.02
      );
    }
  );
}


function showDepartureAlert(
  rallyName,
  departureTimestamp
) {
  if (alertIsOpen) {
    return;
  }

  alertIsOpen = true;

  alertRallyName.textContent =
    rallyName || "集結主";

  alertTime.textContent =
    formatClock(
      departureTimestamp
    );

  alertOverlay.classList.add(
    "show"
  );

  playNotificationSound();

  if ("vibrate" in navigator) {
    navigator.vibrate([
      250,
      100,
      250,
      100,
      500
    ]);
  }
}


function closeDepartureAlert() {
  alertIsOpen = false;

  alertOverlay.classList.remove(
    "show"
  );

  if ("vibrate" in navigator) {
    navigator.vibrate(0);
  }
}

/* =========================================================
   集結カード作成
========================================================= */

function createRallyCard(
  savedData = null
) {
  const fragment =
    rallyCardTemplate.content.cloneNode(
      true
    );

  const card =
    fragment.querySelector(
      ".rally-card"
    );

  Object.assign(
    card.dataset,
    {
      cardMode: "rally",

      enemyMarchMode:
        "manual",

      capturedTimestamp:
        "",

      enemyDeparture:
        "",

      enemyArrival:
        "",

      myDeparture:
        "",

      myArrival:
        "",

      actualDeparture:
        "",

      alerted:
        "false"
    }
  );

  rallyCardList.appendChild(
    fragment
  );

  const addedCard =
    rallyCardList.lastElementChild;

  setupRallyCardEvents(
    addedCard
  );

  if (savedData) {
    applySavedRallyCardData(
      addedCard,
      savedData
    );
  }

  initializeInputHelpers(
    addedCard
  );

  updateRallyCardNumbers();

  updateRallyCardModeDisplay(
    addedCard
  );

  updateEnemyMarchModeDisplay(
    addedCard
  );

  updateEnemyCoordinateEstimate(
    addedCard
  );

  return addedCard;
}


/* =========================================================
   集結カードのイベント
========================================================= */

function setupRallyCardEvents(card) {
  const deleteButton =
    card.querySelector(
      ".delete-rally-button"
    );

  const enemyMarchModeButtons =
    card.querySelectorAll(
      "[data-enemy-march-mode]"
    );

  const cardModeButtons =
    card.querySelectorAll(
      "[data-card-mode]"
    );

  const enemySnowActive =
    card.querySelector(
      ".enemy-snow-leopard-active"
    );

  const enemySnowLevel =
    card.querySelector(
      ".enemy-snow-leopard-level"
    );

  const enemyCoordinateInputs =
    card.querySelectorAll(
      ".enemy-coordinate-x, " +
      ".enemy-coordinate-y"
    );

  const applyEstimateButton =
    card.querySelector(
      ".apply-enemy-estimated-button"
    );

  const calculateButton =
    card.querySelector(
      ".capture-calculate-button"
    );

  const actualDepartureButton =
    card.querySelector(
      ".record-actual-departure-button"
    );


  deleteButton.addEventListener(
    "click",
    () => {
      const cards =
        rallyCardList.querySelectorAll(
          ".rally-card"
        );

      if (cards.length <= 1) {
        clearRallyCardInputs(
          card
        );

        clearRallyCardResult(
          card
        );
      } else {
        card.remove();
      }

      updateRallyCardNumbers();

      analyzeArrivalGaps();

      saveAllData();
    }
  );


  enemyMarchModeButtons.forEach(
    (button) => {
      button.addEventListener(
        "click",
        () => {
          card.dataset
            .enemyMarchMode =
            button.dataset
              .enemyMarchMode;

          updateEnemyMarchModeDisplay(
            card
          );

          clearRallyCardResult(
            card
          );

          updateEnemyCoordinateEstimate(
            card
          );

          saveAllData();
        }
      );
    }
  );


  cardModeButtons.forEach(
    (button) => {
      button.addEventListener(
        "click",
        () => {
          card.dataset.cardMode =
            button.dataset.cardMode;

          updateRallyCardModeDisplay(
            card
          );

          clearRallyCardResult(
            card
          );

          saveAllData();
        }
      );
    }
  );


  enemySnowActive.addEventListener(
    "change",
    () => {
      enemySnowLevel.disabled =
        !enemySnowActive.checked;

      if (
        enemySnowActive.checked &&
        enemySnowLevel.value ===
        "0"
      ) {
        enemySnowLevel.value =
          "1";
      }

      updateEnemyCoordinateEstimate(
        card
      );

      saveAllData();
    }
  );


  enemySnowLevel.addEventListener(
    "change",
    () => {
      updateEnemyCoordinateEstimate(
        card
      );

      saveAllData();
    }
  );


  enemyCoordinateInputs.forEach(
    (input) => {
      input.addEventListener(
        "input",
        () => {
          updateEnemyCoordinateEstimate(
            card
          );

          saveAllData();
        }
      );
    }
  );


  applyEstimateButton.addEventListener(
    "click",
    () => {
      applyEnemyEstimatedMarch(
        card
      );
    }
  );


  calculateButton.addEventListener(
    "click",
    () => {
      prepareAudio();

      calculateRallyCard(
        card
      );
    }
  );


  actualDepartureButton.addEventListener(
    "click",
    () => {
      recordActualDeparture(
        card
      );
    }
  );


  card
    .querySelectorAll(
      "input, select"
    )
    .forEach((element) => {
      element.addEventListener(
        "input",
        saveAllData
      );

      element.addEventListener(
        "change",
        saveAllData
      );
    });
}


/* =========================================================
   集結カード番号
========================================================= */

function updateRallyCardNumbers() {
  rallyCardList
    .querySelectorAll(
      ".rally-card"
    )
    .forEach(
      (card, index) => {
        card.querySelector(
          ".rally-card-number"
        ).textContent =
          String(index + 1);
      }
    );
}


/* =========================================================
   相手の行軍時間入力モード
========================================================= */

function updateEnemyMarchModeDisplay(
  card
) {
  const mode =
    card.dataset.enemyMarchMode ===
    "coordinate"
      ? "coordinate"
      : "manual";

  card
    .querySelectorAll(
      "[data-enemy-march-mode]"
    )
    .forEach((button) => {
      button.classList.toggle(
        "active",
        button.dataset
          .enemyMarchMode ===
          mode
      );
    });

  card
    .querySelector(
      ".enemy-manual-settings"
    )
    .classList.toggle(
      "hidden",
      mode !== "manual"
    );

  card
    .querySelector(
      ".enemy-coordinate-settings"
    )
    .classList.toggle(
      "hidden",
      mode !== "coordinate"
    );
}


/* =========================================================
   集結中 / 行軍中切り替え
========================================================= */

function updateRallyCardModeDisplay(
  card
) {
  const mode =
    card.dataset.cardMode ===
    "march"
      ? "march"
      : "rally";

  card
    .querySelectorAll(
      "[data-card-mode]"
    )
    .forEach((button) => {
      button.classList.toggle(
        "active",
        button.dataset.cardMode ===
          mode
      );
    });

  const label =
    card.querySelector(
      ".remaining-time-label"
    );

  const secondsInput =
    card.querySelector(
      ".remaining-seconds-input"
    );

  if (mode === "march") {
    label.textContent =
      "行軍残り時間";

    secondsInput.placeholder =
      "例：30";
  } else {
    label.textContent =
      "集結残り時間";

    secondsInput.placeholder =
      "例：10";
  }
}


/* =========================================================
   相手座標から行軍時間を推定
========================================================= */

function updateEnemyCoordinateEstimate(
  card
) {
  const defense =
    getDefenseCoordinates();

  const enemyX =
    parseNumber(
      card.querySelector(
        ".enemy-coordinate-x"
      ).value
    );

  const enemyY =
    parseNumber(
      card.querySelector(
        ".enemy-coordinate-y"
      ).value
    );

  const estimatedTimeElement =
    card.querySelector(
      ".enemy-estimated-march-time"
    );

  const distanceElement =
    card.querySelector(
      ".enemy-estimated-distance"
    );

  const normalTimeElement =
    card.querySelector(
      ".enemy-normal-estimated-time"
    );

  if (
    !defense ||
    !Number.isFinite(enemyX) ||
    !Number.isFinite(enemyY)
  ) {
    estimatedTimeElement
      .textContent =
      "未計算";

    distanceElement
      .textContent =
      "--";

    normalTimeElement
      .textContent =
      "--";

    return null;
  }

  const distance =
    calculateDistance(
      enemyX,
      enemyY,
      defense.x,
      defense.y
    );

  const targetType =
    defenseTargetTypeSelect.value ===
    "city"
      ? "city"
      : "castle";

  const normalSeconds =
    estimateNormalMarchSeconds(
      distance,
      targetType
    );

  const enemySnowActive =
    card.querySelector(
      ".enemy-snow-leopard-active"
    ).checked;

  const enemySnowLevel =
    card.querySelector(
      ".enemy-snow-leopard-level"
    ).value;

  const effectiveSeconds =
    applySnowLeopardBuff(
      normalSeconds,
      enemySnowActive,
      enemySnowLevel
    );

  estimatedTimeElement
    .textContent =
    formatDuration(
      effectiveSeconds
    );

  distanceElement
    .textContent =
    `${distance.toFixed(2)}マス`;

  normalTimeElement
    .textContent =
    formatDuration(
      normalSeconds,
      false
    );

  return effectiveSeconds;
}


/* =========================================================
   相手推定時間を手入力欄へ反映
========================================================= */

function applyEnemyEstimatedMarch(
  card
) {
  const seconds =
    updateEnemyCoordinateEstimate(
      card
    );

  if (!Number.isFinite(seconds)) {
    window.alert(
      "相手と防衛施設の座標を入力してください。"
    );

    return;
  }

  setMinuteSecondInputs(
    seconds,
    card.querySelector(
      ".enemy-march-minutes-input"
    ),
    card.querySelector(
      ".enemy-march-seconds-input"
    )
  );

  card.dataset.enemyMarchMode =
    "manual";

  updateEnemyMarchModeDisplay(
    card
  );

  saveAllData();
}


/* =========================================================
   相手の実際の行軍時間を取得
========================================================= */

function getEnemyMarchSeconds(card) {
  if (
    card.dataset.enemyMarchMode ===
    "coordinate"
  ) {
    return updateEnemyCoordinateEstimate(
      card
    );
  }

  return getMinuteSecondValue(
    card.querySelector(
      ".enemy-march-minutes-input"
    ),
    card.querySelector(
      ".enemy-march-seconds-input"
    )
  );
}


/* =========================================================
   差し込み計算
========================================================= */

function calculateRallyCard(card) {
  const myMarchSeconds =
    getMyEffectiveMarchSeconds();

  const enemyMarchSeconds =
    getEnemyMarchSeconds(
      card
    );

  const remainingSeconds =
    getMinuteSecondValue(
      card.querySelector(
        ".remaining-minutes-input"
      ),
      card.querySelector(
        ".remaining-seconds-input"
      )
    );

  const insertDelay =
    parseNumber(
      insertDelayInput.value
    );

  const tapCorrection =
    parseNumber(
      tapCorrectionInput.value
    );

  if (
    !Number.isFinite(myMarchSeconds) ||
    myMarchSeconds <= 0
  ) {
    setResultMessage(
      card,
      "自分の行軍時間を入力してください。",
      "danger"
    );

    return;
  }

  if (
    !Number.isFinite(enemyMarchSeconds) ||
    enemyMarchSeconds <= 0
  ) {
    setResultMessage(
      card,
      "相手の行軍時間を入力してください。",
      "danger"
    );

    return;
  }

  if (
    !Number.isFinite(remainingSeconds) ||
    remainingSeconds < 0
  ) {
    setResultMessage(
      card,
      "現在表示されている残り時間を入力してください。",
      "danger"
    );

    return;
  }

  if (
    !Number.isFinite(insertDelay) ||
    insertDelay < 0
  ) {
    setResultMessage(
      card,
      "差し込み秒数を0以上で入力してください。",
      "danger"
    );

    return;
  }

  if (
    !Number.isFinite(tapCorrection)
  ) {
    setResultMessage(
      card,
      "タップ・通信補正を入力してください。",
      "danger"
    );

    return;
  }

  const capturedTimestamp =
    Date.now();

  let enemyDepartureTimestamp;
  let enemyArrivalTimestamp;

  if (
    card.dataset.cardMode ===
    "march"
  ) {
    enemyArrivalTimestamp =
      capturedTimestamp +
      remainingSeconds * 1000;

    enemyDepartureTimestamp =
      enemyArrivalTimestamp -
      enemyMarchSeconds * 1000;
  } else {
    enemyDepartureTimestamp =
      capturedTimestamp +
      remainingSeconds * 1000;

    enemyArrivalTimestamp =
      enemyDepartureTimestamp +
      enemyMarchSeconds * 1000;
  }

  const myArrivalTimestamp =
    enemyArrivalTimestamp +
    insertDelay * 1000;

  const myDepartureTimestamp =
    myArrivalTimestamp -
    myMarchSeconds * 1000 +
    tapCorrection * 1000;

  card.dataset
    .capturedTimestamp =
    String(
      capturedTimestamp
    );

  card.dataset
    .enemyDeparture =
    String(
      enemyDepartureTimestamp
    );

  card.dataset
    .enemyArrival =
    String(
      enemyArrivalTimestamp
    );

  card.dataset
    .myDeparture =
    String(
      myDepartureTimestamp
    );

  card.dataset
    .myArrival =
    String(
      myArrivalTimestamp
    );

  card.dataset
    .actualDeparture =
    "";

  card.dataset.alerted =
    "false";

  card.classList.remove(
    "card-ready",
    "card-fired"
  );

  displayRallyCardResult(
    card
  );

  clearAccelerationResult(
    card
  );

  updateCardCountdown(
    card
  );

  saveAllData();
}


/* =========================================================
   計算結果を表示
========================================================= */

function displayRallyCardResult(card) {
  card.querySelector(
    ".captured-time-result"
  ).textContent =
    formatClock(
      Number(
        card.dataset
          .capturedTimestamp
      )
    );

  card.querySelector(
    ".enemy-departure-result"
  ).textContent =
    formatClock(
      Number(
        card.dataset
          .enemyDeparture
      )
    );

  card.querySelector(
    ".enemy-arrival-result"
  ).textContent =
    formatClock(
      Number(
        card.dataset
          .enemyArrival
      )
    );

  card.querySelector(
    ".my-departure-result"
  ).textContent =
    formatClock(
      Number(
        card.dataset
          .myDeparture
      )
    );

  card.querySelector(
    ".my-arrival-result"
  ).textContent =
    formatClock(
      Number(
        card.dataset
          .myArrival
      )
    );
}


/* =========================================================
   カウントダウン
========================================================= */

function updateAllCountdowns() {
  rallyCardList
    .querySelectorAll(
      ".rally-card"
    )
    .forEach((card) => {
      updateCardCountdown(
        card
      );
    });

  updateArrivalCountdown();
}


function updateCardCountdown(card) {
  if (
    card.dataset.myDeparture ===
    ""
  ) {
    return;
  }

  const departureTimestamp =
    Number(
      card.dataset.myDeparture
    );

  if (
    !Number.isFinite(
      departureTimestamp
    )
  ) {
    return;
  }

  const remainingMilliseconds =
    departureTimestamp -
    Date.now();

  card.querySelector(
    ".countdown-result"
  ).textContent =
    formatCountdown(
      remainingMilliseconds
    );

  if (
    remainingMilliseconds <
    -3000
  ) {
    card.classList.remove(
      "card-ready"
    );

    card.classList.add(
      "card-fired"
    );

    setResultMessage(
      card,
      "出撃予定時刻を過ぎています。",
      "danger"
    );

    return;
  }

  if (
    remainingMilliseconds <= 0
  ) {
    card.classList.remove(
      "card-ready"
    );

    card.classList.add(
      "card-fired"
    );

    setResultMessage(
      card,
      "今、行軍ボタンを押してください！",
      "success"
    );

    if (
      card.dataset.alerted !==
      "true"
    ) {
      card.dataset.alerted =
        "true";

      const rallyName =
        card.querySelector(
          ".rally-name-input"
        ).value.trim();

      showDepartureAlert(
        rallyName,
        departureTimestamp
      );
    }

    return;
  }

  if (
    remainingMilliseconds <=
    5000
  ) {
    card.classList.add(
      "card-ready"
    );

    card.classList.remove(
      "card-fired"
    );

    setResultMessage(
      card,
      "まもなく出撃です。行軍ボタンを押せる状態で待機してください。",
      "warning"
    );

    return;
  }

  card.classList.remove(
    "card-ready",
    "card-fired"
  );

  const enemyDepartureTimestamp =
    Number(
      card.dataset.enemyDeparture
    );

  if (
    Number.isFinite(
      enemyDepartureTimestamp
    ) &&
    departureTimestamp <
    enemyDepartureTimestamp
  ) {
    setResultMessage(
      card,
      "相手の集結が出発する前に、自分が先に出撃します。",
      "warning"
    );
  } else {
    setResultMessage(
      card,
      "表示された自分の出撃時刻に行軍してください。"
    );
  }
}


/* =========================================================
   加速計算
========================================================= */

function recordActualDeparture(card) {
  if (
    card.dataset.myArrival ===
    ""
  ) {
    window.alert(
      "先に差し込み計算をしてください。"
    );

    return;
  }

  card.dataset.actualDeparture =
    String(
      Date.now()
    );

  displayAccelerationOptions(
    card
  );

  saveAllData();
}


function displayAccelerationOptions(
  card
) {
  const actualDepartureTimestamp =
    Number(
      card.dataset
        .actualDeparture
    );

  const plannedDepartureTimestamp =
    Number(
      card.dataset
        .myDeparture
    );

  const targetArrivalTimestamp =
    Number(
      card.dataset
        .myArrival
    );

  const marchSeconds =
    getMyEffectiveMarchSeconds();

  if (
    !Number.isFinite(
      actualDepartureTimestamp
    ) ||
    !Number.isFinite(
      plannedDepartureTimestamp
    ) ||
    !Number.isFinite(
      targetArrivalTimestamp
    ) ||
    !Number.isFinite(
      marchSeconds
    )
  ) {
    return;
  }

  const delaySeconds =
    (
      actualDepartureTimestamp -
      plannedDepartureTimestamp
    ) / 1000;

  card.querySelector(
    ".actual-departure-time"
  ).textContent =
    formatClock(
      actualDepartureTimestamp
    );

  card.querySelector(
    ".departure-delay-result"
  ).textContent =
    formatSignedSeconds(
      delaySeconds
    );

  const options = [
    {
      label:
        "加速なし",

      durationRate:
        1,

      optionSelector:
        ".no-boost-option",

      arrivalSelector:
        ".no-boost-arrival",

      statusSelector:
        ".no-boost-status"
    },

    {
      label:
        "25%加速",

      durationRate:
        0.75,

      optionSelector:
        ".boost-25-option",

      arrivalSelector:
        ".boost-25-arrival",

      statusSelector:
        ".boost-25-status"
    },

    {
      label:
        "50%加速",

      durationRate:
        0.5,

      optionSelector:
        ".boost-50-option",

      arrivalSelector:
        ".boost-50-arrival",

      statusSelector:
        ".boost-50-status"
    }
  ];

  let bestOption = null;

  options.forEach((option) => {
    const arrivalTimestamp =
      actualDepartureTimestamp +
      marchSeconds *
      option.durationRate *
      1000;

    const differenceSeconds =
      (
        arrivalTimestamp -
        targetArrivalTimestamp
      ) / 1000;

    const optionElement =
      card.querySelector(
        option.optionSelector
      );

    const arrivalElement =
      card.querySelector(
        option.arrivalSelector
      );

    const statusElement =
      card.querySelector(
        option.statusSelector
      );

    optionElement.classList.remove(
      "success",
      "warning",
      "danger"
    );

    arrivalElement.textContent =
      formatClock(
        arrivalTimestamp
      );

    if (
      Math.abs(
        differenceSeconds
      ) <= 0.5
    ) {
      statusElement.textContent =
        "ほぼ目標どおり";

      optionElement.classList.add(
        "success"
      );
    } else if (
      differenceSeconds > 0
    ) {
      statusElement.textContent =
        `${differenceSeconds.toFixed(1)}秒遅れ`;

      optionElement.classList.add(
        differenceSeconds <= 1.5
          ? "warning"
          : "danger"
      );
    } else {
      statusElement.textContent =
        `${Math.abs(differenceSeconds).toFixed(1)}秒早い`;

      optionElement.classList.add(
        Math.abs(
          differenceSeconds
        ) <= 1.5
          ? "warning"
          : "danger"
      );
    }

    if (
      !bestOption ||
      Math.abs(
        differenceSeconds
      ) <
      Math.abs(
        bestOption.differenceSeconds
      )
    ) {
      bestOption = {
        label:
          option.label,

        differenceSeconds
      };
    }
  });

  const bestResultElement =
    card.querySelector(
      ".best-acceleration-text"
    );

  if (!bestOption) {
    bestResultElement.textContent =
      "判定できません";

    return;
  }

  const difference =
    bestOption.differenceSeconds;

  if (
    Math.abs(difference) <=
    0.5
  ) {
    bestResultElement.textContent =
      `${bestOption.label}が最適（ほぼ目標どおり）`;
  } else if (
    difference > 0
  ) {
    bestResultElement.textContent =
      `${bestOption.label}が最適（${difference.toFixed(1)}秒遅れ）`;
  } else {
    bestResultElement.textContent =
      `${bestOption.label}が最適（${Math.abs(difference).toFixed(1)}秒早い）`;
  }
}


/* =========================================================
   加速結果を初期化
========================================================= */

function clearAccelerationResult(card) {
  card.dataset.actualDeparture =
    "";

  card.querySelector(
    ".actual-departure-time"
  ).textContent =
    "未記録";

  card.querySelector(
    ".departure-delay-result"
  ).textContent =
    "--";

  const optionSettings = [
    {
      option:
        ".no-boost-option",

      arrival:
        ".no-boost-arrival",

      status:
        ".no-boost-status"
    },

    {
      option:
        ".boost-25-option",

      arrival:
        ".boost-25-arrival",

      status:
        ".boost-25-status"
    },

    {
      option:
        ".boost-50-option",

      arrival:
        ".boost-50-arrival",

      status:
        ".boost-50-status"
    }
  ];

  optionSettings.forEach(
    (setting) => {
      const optionElement =
        card.querySelector(
          setting.option
        );

      optionElement.classList.remove(
        "success",
        "warning",
        "danger"
      );

      card.querySelector(
        setting.arrival
      ).textContent =
        "--";

      card.querySelector(
        setting.status
      ).textContent =
        "未計算";
    }
  );

  card.querySelector(
    ".best-acceleration-text"
  ).textContent =
    "出撃後に計算できます";
}

/* =========================================================
   集結カードの計算結果を初期化
========================================================= */

function clearRallyCardResult(card) {
  card.dataset.capturedTimestamp =
    "";

  card.dataset.enemyDeparture =
    "";

  card.dataset.enemyArrival =
    "";

  card.dataset.myDeparture =
    "";

  card.dataset.myArrival =
    "";

  card.dataset.actualDeparture =
    "";

  card.dataset.alerted =
    "false";

  card.classList.remove(
    "card-ready",
    "card-fired"
  );

  card.querySelector(
    ".captured-time-result"
  ).textContent =
    "--:--:--.-";

  card.querySelector(
    ".enemy-departure-result"
  ).textContent =
    "--:--:--.-";

  card.querySelector(
    ".enemy-arrival-result"
  ).textContent =
    "--:--:--.-";

  card.querySelector(
    ".my-departure-result"
  ).textContent =
    "--:--:--.-";

  card.querySelector(
    ".my-arrival-result"
  ).textContent =
    "--:--:--.-";

  card.querySelector(
    ".countdown-result"
  ).textContent =
    "未計算";

  setResultMessage(
    card,
    "残り時間を入力して計算してください。"
  );

  clearAccelerationResult(
    card
  );
}


/* =========================================================
   集結カードの入力内容を初期化
========================================================= */

function clearRallyCardInputs(card) {
  card.querySelector(
    ".rally-name-input"
  ).value =
    "";

  card.querySelector(
    ".enemy-march-minutes-input"
  ).value =
    "0";

  card.querySelector(
    ".enemy-march-seconds-input"
  ).value =
    "";

  card.querySelector(
    ".enemy-coordinate-x"
  ).value =
    "";

  card.querySelector(
    ".enemy-coordinate-y"
  ).value =
    "";

  card.querySelector(
    ".enemy-snow-leopard-active"
  ).checked =
    false;

  card.querySelector(
    ".enemy-snow-leopard-level"
  ).value =
    "0";

  card.querySelector(
    ".enemy-snow-leopard-level"
  ).disabled =
    true;

  card.querySelector(
    ".remaining-minutes-input"
  ).value =
    "0";

  card.querySelector(
    ".remaining-seconds-input"
  ).value =
    "";

  card.dataset.cardMode =
    "rally";

  card.dataset.enemyMarchMode =
    "manual";

  updateRallyCardModeDisplay(
    card
  );

  updateEnemyMarchModeDisplay(
    card
  );

  updateEnemyCoordinateEstimate(
    card
  );
}


/* =========================================================
   全カードの結果を初期化
========================================================= */

function clearAllRallyResults() {
  rallyCardList
    .querySelectorAll(
      ".rally-card"
    )
    .forEach((card) => {
      clearRallyCardResult(
        card
      );
    });

  gapAnalysisResult.className =
    "empty-result";

  gapAnalysisResult.textContent =
    "2人以上の相手を計算すると着弾間隔を分析できます。";

  saveAllData();
}


/* =========================================================
   着弾順に並び替え
========================================================= */

function sortCardsByArrival() {
  const cards =
    Array.from(
      rallyCardList.querySelectorAll(
        ".rally-card"
      )
    );

  cards.sort(
    (cardA, cardB) => {
      const arrivalA =
        cardA.dataset.enemyArrival !==
        ""
          ? Number(
              cardA.dataset.enemyArrival
            )
          : Number.POSITIVE_INFINITY;

      const arrivalB =
        cardB.dataset.enemyArrival !==
        ""
          ? Number(
              cardB.dataset.enemyArrival
            )
          : Number.POSITIVE_INFINITY;

      return arrivalA - arrivalB;
    }
  );

  cards.forEach((card) => {
    rallyCardList.appendChild(
      card
    );
  });

  updateRallyCardNumbers();

  saveAllData();
}


/* =========================================================
   多段着弾分析
========================================================= */

function analyzeArrivalGaps() {
  const calculatedCards =
    Array.from(
      rallyCardList.querySelectorAll(
        ".rally-card"
      )
    )
      .filter((card) => {
        return (
          card.dataset.enemyArrival !==
          ""
        );
      })
      .sort((cardA, cardB) => {
        return (
          Number(
            cardA.dataset.enemyArrival
          ) -
          Number(
            cardB.dataset.enemyArrival
          )
        );
      });

  if (
    calculatedCards.length < 2
  ) {
    gapAnalysisResult.className =
      "empty-result";

    gapAnalysisResult.textContent =
      "2人以上の相手を計算すると着弾間隔を分析できます。";

    return;
  }

  const list =
    document.createElement(
      "div"
    );

  list.className =
    "gap-analysis-list";

  for (
    let index = 0;
    index <
    calculatedCards.length - 1;
    index += 1
  ) {
    const firstCard =
      calculatedCards[index];

    const secondCard =
      calculatedCards[
        index + 1
      ];

    const firstArrival =
      Number(
        firstCard.dataset.enemyArrival
      );

    const secondArrival =
      Number(
        secondCard.dataset.enemyArrival
      );

    const gapSeconds =
      (
        secondArrival -
        firstArrival
      ) / 1000;

    const firstName =
      firstCard.querySelector(
        ".rally-name-input"
      ).value.trim() ||
      `集結${index + 1}`;

    const secondName =
      secondCard.querySelector(
        ".rally-name-input"
      ).value.trim() ||
      `集結${index + 2}`;

    const item =
      document.createElement(
        "article"
      );

    item.className =
      "gap-analysis-item";

    let evaluation;

    if (gapSeconds >= 1.5) {
      item.classList.add(
        "good"
      );

      evaluation =
        "差し込み候補";
    } else if (
      gapSeconds >= 0.8
    ) {
      item.classList.add(
        "medium"
      );

      evaluation =
        "成功率低め";
    } else {
      item.classList.add(
        "bad"
      );

      evaluation =
        "差し込み困難";
    }

    item.innerHTML = `
      <strong>
        ${escapeHtml(firstName)}
        →
        ${escapeHtml(secondName)}
      </strong>

      <p>
        着弾間隔：
        <strong>
          ${gapSeconds.toFixed(1)}秒
        </strong>
        ／
        ${evaluation}
      </p>

      <small>
        ${formatClock(firstArrival)}
        →
        ${formatClock(secondArrival)}
      </small>
    `;

    list.appendChild(
      item
    );
  }

  gapAnalysisResult.className =
    "";

  gapAnalysisResult.innerHTML =
    "";

  gapAnalysisResult.appendChild(
    list
  );
}


/* =========================================================
   指定時刻への着弾計算
========================================================= */

function calculateArrivalDeparture() {
  const marchSeconds =
    getMyEffectiveMarchSeconds();

  const hour =
    parseNumber(
      targetArrivalHourInput.value
    );

  const minute =
    parseNumber(
      targetArrivalMinuteInput.value
    );

  const second =
    parseNumber(
      targetArrivalSecondInput.value
    );

  if (
    !Number.isFinite(
      marchSeconds
    ) ||
    marchSeconds <= 0
  ) {
    window.alert(
      "自分の行軍時間を入力してください。"
    );

    return;
  }

  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    !Number.isFinite(second) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second >= 60
  ) {
    window.alert(
      "正しい着弾時刻を入力してください。"
    );

    return;
  }

  const targetDate =
    new Date();

  const wholeSecond =
    Math.floor(
      second
    );

  const milliseconds =
    Math.round(
      (
        second -
        wholeSecond
      ) * 1000
    );

  if (
    displayTimezone === "UTC"
  ) {
    targetDate.setUTCHours(
      Math.floor(hour),
      Math.floor(minute),
      wholeSecond,
      milliseconds
    );
  } else {
    targetDate.setHours(
      Math.floor(hour),
      Math.floor(minute),
      wholeSecond,
      milliseconds
    );
  }

  /*
    入力時刻がすでに過ぎている場合は
    翌日の同時刻として扱う
  */

  if (
    targetDate.getTime() <
    Date.now() - 1000
  ) {
    targetDate.setDate(
      targetDate.getDate() + 1
    );
  }

  const tapCorrection =
    parseNumber(
      tapCorrectionInput.value
    ) || 0;

  const targetTimestamp =
    targetDate.getTime();

  arrivalDepartureTimestamp =
    targetTimestamp -
    marchSeconds * 1000 +
    tapCorrection * 1000;

  arrivalTargetResult.textContent =
    formatClock(
      targetTimestamp
    );

  arrivalDepartureResult.textContent =
    formatClock(
      arrivalDepartureTimestamp
    );

  updateArrivalCountdown();
}


/* =========================================================
   指定着弾のカウントダウン
========================================================= */

function updateArrivalCountdown() {
  if (
    !Number.isFinite(
      arrivalDepartureTimestamp
    )
  ) {
    return;
  }

  arrivalCountdownResult.textContent =
    formatCountdown(
      arrivalDepartureTimestamp -
      Date.now()
    );
}


/* =========================================================
   カード保存データ作成
========================================================= */

function collectRallyCardData(card) {
  return {
    name:
      card.querySelector(
        ".rally-name-input"
      ).value,

    enemyMarchMode:
      card.dataset.enemyMarchMode,

    enemyMinutes:
      card.querySelector(
        ".enemy-march-minutes-input"
      ).value,

    enemySeconds:
      card.querySelector(
        ".enemy-march-seconds-input"
      ).value,

    enemyCoordinateX:
      card.querySelector(
        ".enemy-coordinate-x"
      ).value,

    enemyCoordinateY:
      card.querySelector(
        ".enemy-coordinate-y"
      ).value,

    enemySnowActive:
      card.querySelector(
        ".enemy-snow-leopard-active"
      ).checked,

    enemySnowLevel:
      card.querySelector(
        ".enemy-snow-leopard-level"
      ).value,

    cardMode:
      card.dataset.cardMode,

    remainingMinutes:
      card.querySelector(
        ".remaining-minutes-input"
      ).value,

    remainingSeconds:
      card.querySelector(
        ".remaining-seconds-input"
      ).value
  };
}


/* =========================================================
   全保存データ作成
========================================================= */

function createSaveData() {
  const cards =
    Array.from(
      rallyCardList.querySelectorAll(
        ".rally-card"
      )
    );

  return {
    version:
      30,

    displayTimezone,

    currentAppMode,

    currentMarchInputMode,

    defense: {
      x:
        defenseCoordinateXInput.value,

      y:
        defenseCoordinateYInput.value,

      targetType:
        defenseTargetTypeSelect.value
    },

    myMarch: {
      minutes:
        myMarchMinutesInput.value,

      seconds:
        myMarchSecondsInput.value
    },

    myCoordinates: {
      x:
        myCoordinateXInput.value,

      y:
        myCoordinateYInput.value
    },

    mySnowLeopard: {
      active:
        snowLeopardActiveInput.checked,

      level:
        snowLeopardLevelSelect.value
    },

    corrections: {
      insertDelay:
        insertDelayInput.value,

      tapCorrection:
        tapCorrectionInput.value
    },

    targetArrival: {
      hour:
        targetArrivalHourInput.value,

      minute:
        targetArrivalMinuteInput.value,

      second:
        targetArrivalSecondInput.value
    },

    cards:
      cards.map(
        collectRallyCardData
      )
  };
}


/* =========================================================
   ローカル保存
========================================================= */

function saveAllData() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        createSaveData()
      )
    );
  } catch (error) {
    console.warn(
      "データを保存できませんでした。",
      error
    );
  }
}


/* =========================================================
   カード保存データを反映
========================================================= */

function applySavedRallyCardData(
  card,
  savedData
) {
  card.querySelector(
    ".rally-name-input"
  ).value =
    savedData.name || "";

  card.dataset.enemyMarchMode =
    savedData.enemyMarchMode ===
    "coordinate"
      ? "coordinate"
      : "manual";

  card.querySelector(
    ".enemy-march-minutes-input"
  ).value =
    savedData.enemyMinutes ||
    "0";

  card.querySelector(
    ".enemy-march-seconds-input"
  ).value =
    savedData.enemySeconds ||
    "";

  card.querySelector(
    ".enemy-coordinate-x"
  ).value =
    savedData.enemyCoordinateX ||
    "";

  card.querySelector(
    ".enemy-coordinate-y"
  ).value =
    savedData.enemyCoordinateY ||
    "";

  card.querySelector(
    ".enemy-snow-leopard-active"
  ).checked =
    Boolean(
      savedData.enemySnowActive
    );

  card.querySelector(
    ".enemy-snow-leopard-level"
  ).value =
    savedData.enemySnowLevel ||
    "0";

  card.querySelector(
    ".enemy-snow-leopard-level"
  ).disabled =
    !savedData.enemySnowActive;

  card.dataset.cardMode =
    savedData.cardMode ===
    "march"
      ? "march"
      : "rally";

  card.querySelector(
    ".remaining-minutes-input"
  ).value =
    savedData.remainingMinutes ||
    "0";

  card.querySelector(
    ".remaining-seconds-input"
  ).value =
    savedData.remainingSeconds ||
    "";
}


/* =========================================================
   保存データ読み込み
========================================================= */

function loadSavedData() {
  let savedData = null;

  try {
    const savedText =
      localStorage.getItem(
        STORAGE_KEY
      );

    if (savedText) {
      savedData =
        JSON.parse(
          savedText
        );
    }
  } catch (error) {
    console.warn(
      "保存データを読み込めませんでした。",
      error
    );
  }

  if (!savedData) {
    createRallyCard();

    updateTimezoneToggleAppearance();

    return;
  }

  displayTimezone =
    savedData.displayTimezone ===
    "UTC"
      ? "UTC"
      : "JST";

  defenseCoordinateXInput.value =
    savedData.defense?.x ||
    "";

  defenseCoordinateYInput.value =
    savedData.defense?.y ||
    "";

  defenseTargetTypeSelect.value =
    savedData.defense?.targetType ===
    "city"
      ? "city"
      : "castle";

  myMarchMinutesInput.value =
    savedData.myMarch?.minutes ||
    "0";

  myMarchSecondsInput.value =
    savedData.myMarch?.seconds ||
    "";

  myCoordinateXInput.value =
    savedData.myCoordinates?.x ||
    "";

  myCoordinateYInput.value =
    savedData.myCoordinates?.y ||
    "";

  snowLeopardActiveInput.checked =
    Boolean(
      savedData
        .mySnowLeopard
        ?.active
    );

  snowLeopardLevelSelect.value =
    savedData
      .mySnowLeopard
      ?.level ||
    "0";

  insertDelayInput.value =
    savedData.corrections
      ?.insertDelay ||
    "0.5";

  tapCorrectionInput.value =
    savedData.corrections
      ?.tapCorrection ||
    "0";

  targetArrivalHourInput.value =
    savedData.targetArrival
      ?.hour ||
    "";

  targetArrivalMinuteInput.value =
    savedData.targetArrival
      ?.minute ||
    "";

  targetArrivalSecondInput.value =
    savedData.targetArrival
      ?.second ||
    "";

  rallyCardList.innerHTML =
    "";

  if (
    Array.isArray(
      savedData.cards
    ) &&
    savedData.cards.length > 0
  ) {
    savedData.cards.forEach(
      (cardData) => {
        createRallyCard(
          cardData
        );
      }
    );
  } else {
    createRallyCard();
  }

  setAppMode(
    savedData.currentAppMode
  );

  setMyMarchInputMode(
    savedData.currentMarchInputMode
  );

  updateMySnowLeopardControls();

  updateTimezoneToggleAppearance();

  updateMyEstimatedMarch();

  updateMyMarchDisplays();
}


/* =========================================================
   JSON書き出し
========================================================= */

function exportData() {
  const data =
    createSaveData();

  const jsonText =
    JSON.stringify(
      data,
      null,
      2
    );

  const blob =
    new Blob(
      [jsonText],
      {
        type:
          "application/json"
      }
    );

  const url =
    URL.createObjectURL(
      blob
    );

  const link =
    document.createElement(
      "a"
    );

  link.href =
    url;

  link.download =
    "wos-timing-data.json";

  document.body.appendChild(
    link
  );

  link.click();

  link.remove();

  URL.revokeObjectURL(
    url
  );
}


/* =========================================================
   JSON読み込み
========================================================= */

function importDataFromFile(file) {
  const reader =
    new FileReader();

  reader.addEventListener(
    "load",
    () => {
      try {
        const importedData =
          JSON.parse(
            String(
              reader.result
            )
          );

        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(
            importedData
          )
        );

        window.location.reload();
      } catch (error) {
        window.alert(
          "JSONファイルを読み込めませんでした。"
        );
      }
    }
  );

  reader.readAsText(
    file
  );
}


/* =========================================================
   イベント登録：タイムゾーン
========================================================= */

jstButton.addEventListener(
  "click",
  () => {
    setDisplayTimezone(
      "JST"
    );
  }
);

utcButton.addEventListener(
  "click",
  () => {
    setDisplayTimezone(
      "UTC"
    );
  }
);


/* =========================================================
   イベント登録：画面切り替え
========================================================= */

insertModeButton.addEventListener(
  "click",
  () => {
    setAppMode(
      "insert"
    );
  }
);

arrivalModeButton.addEventListener(
  "click",
  () => {
    setAppMode(
      "arrival"
    );
  }
);

manualMarchModeButton.addEventListener(
  "click",
  () => {
    setMyMarchInputMode(
      "manual"
    );
  }
);

coordinateMarchModeButton.addEventListener(
  "click",
  () => {
    setMyMarchInputMode(
      "coordinate"
    );
  }
);


/* =========================================================
   イベント登録：座標
========================================================= */

[
  defenseCoordinateXInput,
  defenseCoordinateYInput
].forEach((input) => {
  input.addEventListener(
    "input",
    () => {
      updateMyEstimatedMarch();

      rallyCardList
        .querySelectorAll(
          ".rally-card"
        )
        .forEach(
          updateEnemyCoordinateEstimate
        );

      saveAllData();
    }
  );
});

defenseTargetTypeSelect.addEventListener(
  "change",
  () => {
    updateMyEstimatedMarch();

    rallyCardList
      .querySelectorAll(
        ".rally-card"
      )
      .forEach(
        updateEnemyCoordinateEstimate
      );

    saveAllData();
  }
);

[
  myCoordinateXInput,
  myCoordinateYInput
].forEach((input) => {
  input.addEventListener(
    "input",
    () => {
      updateMyEstimatedMarch();

      saveAllData();
    }
  );
});

applyEstimatedMarchButton.addEventListener(
  "click",
  () => {
    const estimatedSeconds =
      updateMyEstimatedMarch();

    if (
      !Number.isFinite(
        estimatedSeconds
      )
    ) {
      window.alert(
        "自分と防衛施設の座標を入力してください。"
      );

      return;
    }

    setMinuteSecondInputs(
      estimatedSeconds,
      myMarchMinutesInput,
      myMarchSecondsInput
    );

    setMyMarchInputMode(
      "manual"
    );

    updateMyMarchDisplays();

    saveAllData();
  }
);


/* =========================================================
   イベント登録：ユキヒョウ
========================================================= */

snowLeopardActiveInput.addEventListener(
  "change",
  updateMySnowLeopardControls
);

snowLeopardLevelSelect.addEventListener(
  "change",
  () => {
    updateMyMarchDisplays();

    saveAllData();
  }
);


/* =========================================================
   イベント登録：共通入力
========================================================= */

[
  myMarchMinutesInput,
  myMarchSecondsInput,
  insertDelayInput,
  tapCorrectionInput
].forEach((input) => {
  input.addEventListener(
    "input",
    () => {
      updateMyMarchDisplays();

      saveAllData();
    }
  );
});


/* =========================================================
   イベント登録：集結カード
========================================================= */

addRallyButton.addEventListener(
  "click",
  () => {
    const card =
      createRallyCard();

    saveAllData();

    card.scrollIntoView({
      behavior:
        "smooth",

      block:
        "center"
    });

    card.querySelector(
      ".rally-name-input"
    ).focus();
  }
);

sortByArrivalButton.addEventListener(
  "click",
  sortCardsByArrival
);

clearResultsButton.addEventListener(
  "click",
  clearAllRallyResults
);

notificationTestButton.addEventListener(
  "click",
  () => {
    prepareAudio();

    showDepartureAlert(
      "通知テスト",
      Date.now()
    );
  }
);

analyzeGapsButton.addEventListener(
  "click",
  analyzeArrivalGaps
);


/* =========================================================
   イベント登録：着弾時刻
========================================================= */

calculateArrivalButton.addEventListener(
  "click",
  calculateArrivalDeparture
);

[
  targetArrivalHourInput,
  targetArrivalMinuteInput,
  targetArrivalSecondInput
].forEach((input) => {
  input.addEventListener(
    "input",
    saveAllData
  );
});


/* =========================================================
   イベント登録：データ管理
========================================================= */

exportDataButton.addEventListener(
  "click",
  exportData
);

importDataButton.addEventListener(
  "click",
  () => {
    importFileInput.click();
  }
);

importFileInput.addEventListener(
  "change",
  () => {
    const file =
      importFileInput
        .files?.[0];

    if (file) {
      importDataFromFile(
        file
      );
    }

    importFileInput.value =
      "";
  }
);

resetAllDataButton.addEventListener(
  "click",
  () => {
    const confirmed =
      window.confirm(
        "入力内容と保存データをすべて初期化しますか？"
      );

    if (!confirmed) {
      return;
    }

    localStorage.removeItem(
      STORAGE_KEY
    );

    window.location.reload();
  }
);


/* =========================================================
   イベント登録：通知
========================================================= */

closeAlertButton.addEventListener(
  "click",
  closeDepartureAlert
);

alertOverlay.addEventListener(
  "click",
  (event) => {
    if (
      event.target ===
      alertOverlay
    ) {
      closeDepartureAlert();
    }
  }
);


/* =========================================================
   初期起動
========================================================= */

initializeInputHelpers();

loadSavedData();

updateTimezoneToggleAppearance();

updateCurrentClock();

updateAllCountdowns();

updateMyMarchDisplays();


setInterval(
  () => {
    updateCurrentClock();

    updateAllCountdowns();
  },
  100
);





/* =========================================================
   WOS スクショOCR Ver.3.6
   集結終了時刻固定・再計算ズレ防止版

   4041行目以降をすべて置き換える

   ・赤い攻撃画面 / 青い防衛画面
   ・OCR 6パターン認識
   ・認識失敗時は手入力可能
   ・集結1～3件対応
   ・スクショ撮影時刻から期限を算出
   ・計算を押し直しても期限を固定
   ・再読み込み後も期限を復元
   ・手動で残り時間を変更すると固定解除
   ・既存の距離計算式は変更しない
========================================================= */

(() => {
  "use strict";

  const get = id =>
    document.getElementById(id);

  const imageInput = get("ocrImage");
  const captureInput = get("ocrCaptureTime");
  const readButton = get("ocrReadButton");
  const importButton = get("ocrImportButton");
  const replaceExistingInput = get(
    "ocrReplaceExisting"
  );
  const nextScreenshotButton = get(
    "nextScreenshotButton"
  );
  const statusElement = get("ocrStatus");
  const candidatesElement = get("ocrCandidates");
  const rawElement = get("ocrRaw");

  if (
    !imageInput ||
    !captureInput ||
    !readButton ||
    !importButton ||
    !statusElement ||
    !candidatesElement
  ) {
    console.error(
      "OCRに必要な画面要素がありません"
    );
    return;
  }

  const rows = [
    { y: 0.199 },
    { y: 0.460 },
    { y: 0.720 }
  ];

  const horizontalAreas = [
    { x: 0.70, w: 0.27 },
    { x: 0.78, w: 0.19 }
  ];

  let recognized = [];
  let reading = false;
  let importing = false;
  let automaticFlow = false;

  function setStatus(message) {
    statusElement.textContent = message;
  }

  function setImportEnabled(enabled) {
    importButton.hidden = !enabled;
    importButton.disabled = !enabled;
  }

  function isOcrCard(card) {
    return Boolean(
      card.dataset.ocrSource === "true" ||
      card.dataset.ocrDeadline ||
      card.dataset.ocrCapturedAt ||
      card.querySelector(".rally-name-input")
        ?.value.startsWith("OCR集結")
    );
  }

  function getOcrSlot(card, fallbackIndex = 0) {
    const savedSlot = Number(card.dataset.ocrSlot);

    if (Number.isInteger(savedSlot) && savedSlot > 0) {
      return savedSlot;
    }

    const name = card.querySelector(
      ".rally-name-input"
    )?.value || "";
    const match = name.match(/OCR集結\s*(\d+)/);

    return match
      ? Number(match[1])
      : fallbackIndex + 1;
  }

  function isEmptyStarterCard(card) {
    if (isOcrCard(card)) return false;

    const value = selector =>
      card.querySelector(selector)?.value || "";

    return (
      !value(".rally-name-input").trim() &&
      Number(value(".enemy-march-minutes-input") || 0) === 0 &&
      Number(value(".enemy-march-seconds-input") || 0) === 0 &&
      !value(".enemy-coordinate-x").trim() &&
      !value(".enemy-coordinate-y").trim() &&
      Number(value(".remaining-minutes-input") || 0) === 0 &&
      Number(value(".remaining-seconds-input") || 0) === 0
    );
  }

  function captureEnemySettings(card) {
    const value = selector =>
      card.querySelector(selector)?.value || "";

    return {
      name: value(".rally-name-input"),
      enemyMarchMode:
        card.dataset.enemyMarchMode || "manual",
      enemyMinutes:
        value(".enemy-march-minutes-input"),
      enemySeconds:
        value(".enemy-march-seconds-input"),
      enemyCoordinateX:
        value(".enemy-coordinate-x"),
      enemyCoordinateY:
        value(".enemy-coordinate-y"),
      enemySnowActive: Boolean(
        card.querySelector(
          ".enemy-snow-leopard-active"
        )?.checked
      ),
      enemySnowLevel:
        value(".enemy-snow-leopard-level") || "0"
    };
  }

  function applyEnemySettings(card, settings) {
    if (!settings) return false;

    const setValue = (selector, value) => {
      const input = card.querySelector(selector);
      if (input) input.value = value ?? "";
    };

    if (
      settings.name &&
      !settings.name.startsWith("OCR集結")
    ) {
      setValue(".rally-name-input", settings.name);
    }

    card.dataset.enemyMarchMode =
      settings.enemyMarchMode === "coordinate"
        ? "coordinate"
        : "manual";

    setValue(
      ".enemy-march-minutes-input",
      settings.enemyMinutes || "0"
    );
    setValue(
      ".enemy-march-seconds-input",
      settings.enemySeconds || ""
    );
    setValue(
      ".enemy-coordinate-x",
      settings.enemyCoordinateX || ""
    );
    setValue(
      ".enemy-coordinate-y",
      settings.enemyCoordinateY || ""
    );

    const snowActive = card.querySelector(
      ".enemy-snow-leopard-active"
    );
    const snowLevel = card.querySelector(
      ".enemy-snow-leopard-level"
    );

    if (snowActive) {
      snowActive.checked =
        Boolean(settings.enemySnowActive);
    }

    if (snowLevel) {
      snowLevel.value =
        settings.enemySnowLevel || "0";
      snowLevel.disabled =
        !settings.enemySnowActive;
    }

    updateEnemyMarchModeDisplay(card);
    updateEnemyCoordinateEstimate(card);

    return true;
  }

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  function formatSeconds(seconds) {
    const total = Math.max(
      0,
      Math.floor(seconds)
    );

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(
      (total % 3600) / 60
    );
    const remaining = total % 60;

    return (
      pad(hours) + ":" +
      pad(minutes) + ":" +
      pad(remaining)
    );
  }

  function formatLocalDate(timestamp) {
    const date = new Date(timestamp);

    return (
      date.getFullYear() + "-" +
      pad(date.getMonth() + 1) + "-" +
      pad(date.getDate()) + "T" +
      pad(date.getHours()) + ":" +
      pad(date.getMinutes()) + ":" +
      pad(date.getSeconds())
    );
  }

  function parseTime(text) {
    const normalized = String(text)
      .replace(/[Oo]/g, "0")
      .replace(/[Il|]/g, "1")
      .replace(/：/g, ":")
      .replace(/[．。]/g, ":")
      .replace(/\s*:\s*/g, ":")
      .trim();

    const match = normalized.match(
      /(\d{1,2}):([0-5]\d):([0-5]\d)/
    );

    if (!match) return null;

    const hours = Number(match[1]);

    if (hours > 23) return null;

    return (
      hours * 3600 +
      Number(match[2]) * 60 +
      Number(match[3])
    );
  }

  function parseManualTime(text) {
    const match = String(text)
      .trim()
      .match(
        /^(\d{1,2}):([0-5]\d):([0-5]\d)$/
      );

    if (!match) return null;

    const hours = Number(match[1]);

    if (hours > 23) return null;

    return (
      hours * 3600 +
      Number(match[2]) * 60 +
      Number(match[3])
    );
  }

  /* =====================================================
     集結終了時刻の固定
  ===================================================== */

  function getDeadline(card) {
    const value = card.dataset.ocrDeadline;

    if (
      value === undefined ||
      value === ""
    ) {
      return null;
    }

    const timestamp = Number(value);

    return Number.isFinite(timestamp)
      ? timestamp
      : null;
  }

  function setDeadline(card, timestamp) {
    if (!Number.isFinite(timestamp)) {
      return;
    }

    card.dataset.ocrDeadline =
      String(timestamp);

    card.dataset.ocrFixed = "true";
  }

  function clearDeadline(card) {
    delete card.dataset.ocrDeadline;
    delete card.dataset.ocrFixed;
  }

  /*
   * OCR取り込み済みカードだけ、
   * 計算時の基準時刻を固定する。
   *
   * 元の calculateRallyCard はそのまま利用。
   * 計算結果の時刻だけ補正する。
   */
  const originalCalculateRallyCard =
    calculateRallyCard;

  calculateRallyCard = function(card) {
    const deadline = getDeadline(card);

    /*
     * OCR以外のカードは
     * 従来の計算方法を維持する。
     */
    if (deadline === null) {
      return originalCalculateRallyCard(card);
    }

    /*
     * まず既存の計算処理を実行。
     * 入力値チェックや速度計算は変更しない。
     */
    originalCalculateRallyCard(card);

    const isMarch =
      card.dataset.cardMode === "march";

    const calculatedBase = Number(
      isMarch
        ? card.dataset.enemyArrival
        : card.dataset.enemyDeparture
    );

    const baseValue =
      isMarch
        ? card.dataset.enemyArrival
        : card.dataset.enemyDeparture;

    /*
     * 元の計算が失敗していたら
     * 結果を上書きしない。
     */
    if (
      baseValue === "" ||
      !Number.isFinite(calculatedBase)
    ) {
      return;
    }

    /*
     * 元の計算で求めた時刻と
     * スクショから確定した時刻との差。
     */
    const correction =
      deadline - calculatedBase;

    const keys = [
      "enemyDeparture",
      "enemyArrival",
      "myDeparture",
      "myArrival"
    ];

    /*
     * 全時刻を同じだけ補正。
     * 行軍時間・差し込み秒数は維持。
     */
    for (const key of keys) {
      const value = card.dataset[key];

      if (
        value === undefined ||
        value === ""
      ) {
        continue;
      }

      const timestamp = Number(value);

      if (Number.isFinite(timestamp)) {
        card.dataset[key] = String(
          timestamp + correction
        );
      }
    }

    /*
     * 表示とカウントダウンを
     * 補正後の時刻で更新。
     */
    displayRallyCardResult(card);
    updateCardCountdown(card);

    saveAllData();
  };

  /* =====================================================
     固定時刻の保存
  ===================================================== */

  const originalCollectRallyCardData =
    collectRallyCardData;

  collectRallyCardData = function(card) {
    const data =
      originalCollectRallyCardData(card);

    const deadline = getDeadline(card);

    if (deadline !== null) {
      data.ocrDeadline = deadline;
    }

    if (card.dataset.ocrSource === "true") {
      data.ocrSource = true;
      data.ocrSlot = Number(
        card.dataset.ocrSlot || 0
      ) || null;
      data.ocrCapturedAt = Number(
        card.dataset.ocrCapturedAt || 0
      ) || null;
      data.ocrOriginalSeconds = Number(
        card.dataset.ocrOriginalSeconds || 0
      ) || null;
    }

    return data;
  };

  /*
   * 今後、保存データをカードへ復元するときも
   * OCRの固定時刻を復元する。
   */
  const originalApplySavedRallyCardData =
    applySavedRallyCardData;

  applySavedRallyCardData = function(
    card,
    savedData
  ) {
    originalApplySavedRallyCardData(
      card,
      savedData
    );

    const deadline = Number(
      savedData?.ocrDeadline
    );

    if (
      savedData?.ocrDeadline != null &&
      Number.isFinite(deadline)
    ) {
      setDeadline(card, deadline);
    }

    if (savedData?.ocrSource) {
      card.dataset.ocrSource = "true";

      if (savedData.ocrSlot != null) {
        card.dataset.ocrSlot =
          String(savedData.ocrSlot);
      }

      if (savedData.ocrCapturedAt != null) {
        card.dataset.ocrCapturedAt =
          String(savedData.ocrCapturedAt);
      }

      if (savedData.ocrOriginalSeconds != null) {
        card.dataset.ocrOriginalSeconds =
          String(savedData.ocrOriginalSeconds);
      }
    }
  };

  /*
   * この追加コードより先に
   * loadSavedData() が実行されているため、
   * 現在表示中のカードも復元する。
   */
  try {
    const savedText =
      localStorage.getItem(STORAGE_KEY);

    if (savedText) {
      const saved = JSON.parse(savedText);

      const cards = Array.from(
        get("rallyCardList")
          .querySelectorAll(".rally-card")
      );

      if (Array.isArray(saved.cards)) {
        saved.cards.forEach((data, index) => {
          const card = cards[index];

          if (!card) return;

          const deadline = Number(
            data.ocrDeadline
          );

          if (
            data.ocrDeadline != null &&
            Number.isFinite(deadline)
          ) {
            setDeadline(card, deadline);
          }

          if (data.ocrSource) {
            card.dataset.ocrSource = "true";

            if (data.ocrSlot != null) {
              card.dataset.ocrSlot =
                String(data.ocrSlot);
            }

            if (data.ocrCapturedAt != null) {
              card.dataset.ocrCapturedAt =
                String(data.ocrCapturedAt);
            }

            if (data.ocrOriginalSeconds != null) {
              card.dataset.ocrOriginalSeconds =
                String(data.ocrOriginalSeconds);
            }
          }
        });
      }
    }
  } catch (error) {
    console.warn(
      "OCR固定時刻の復元に失敗",
      error
    );
  }

  /* =====================================================
     手動変更時の固定解除
  ===================================================== */

  /*
   * 残り時間を手入力で変更した場合、
   * OCR撮影時点の固定時刻は使わない。
   *
   * inputイベントはユーザー操作時に発火。
   * プログラムから値を設定するだけでは
   * 通常発火しない。
   */
  const rallyList = get("rallyCardList");

  rallyList.addEventListener(
    "input",
    event => {
      const target = event.target;

      if (
        !target.matches(
          ".remaining-minutes-input, " +
          ".remaining-seconds-input"
        )
      ) {
        return;
      }

      const card =
        target.closest(".rally-card");

      if (!card) return;

      if (getDeadline(card) !== null) {
        clearDeadline(card);
        saveAllData();
      }
    }
  );

  /*
   * 集結中 / 行軍中を手動で切り替えた場合も
   * 以前の固定時刻は解除する。
   */
  rallyList.addEventListener(
    "click",
    event => {
      const button = event.target.closest(
        "[data-card-mode]"
      );

      if (!button) return;

      const card =
        button.closest(".rally-card");

      if (!card) return;

      if (getDeadline(card) !== null) {
        clearDeadline(card);
        saveAllData();
      }
    },
    true
  );

  /* =====================================================
     OCR画像処理
  ===================================================== */

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url =
        URL.createObjectURL(file);

      const image = new Image();

      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(
          new Error(
            "スクショを開けませんでした"
          )
        );
      };

      image.src = url;
    });
  }

  function makeCrop(
    image,
    row,
    horizontal,
    variant
  ) {
    const area = {
      x: horizontal.x,
      y: row.y - 0.019,
      w: horizontal.w,
      h: 0.038
    };

    const sx = Math.max(
      0,
      Math.floor(image.width * area.x)
    );

    const sy = Math.max(
      0,
      Math.floor(image.height * area.y)
    );

    const sw = Math.min(
      image.width - sx,
      Math.ceil(image.width * area.w)
    );

    const sh = Math.min(
      image.height - sy,
      Math.ceil(image.height * area.h)
    );

    const scale = 4;
    const padding = 20;

    const canvas =
      document.createElement("canvas");

    canvas.width =
      sw * scale + padding * 2;

    canvas.height =
      sh * scale + padding * 2;

    const context =
      canvas.getContext("2d", {
        willReadFrequently: true
      });

    if (!context) {
      throw new Error(
        "画像の切り抜きに失敗しました"
      );
    }

    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.drawImage(
      image,
      sx,
      sy,
      sw,
      sh,
      padding,
      padding,
      sw * scale,
      sh * scale
    );

    if (variant === "original") {
      return canvas;
    }

    const data = context.getImageData(
      padding,
      padding,
      sw * scale,
      sh * scale
    );

    const pixels = data.data;

    for (
      let index = 0;
      index < pixels.length;
      index += 4
    ) {
      const red = pixels[index];
      const green = pixels[index + 1];
      const blue = pixels[index + 2];

      let value;

      if (variant === "white") {
        const minimum = Math.min(
          red,
          green,
          blue
        );

        const maximum = Math.max(
          red,
          green,
          blue
        );

        const isLight =
          minimum >= 150 &&
          maximum >= 180 &&
          maximum - minimum < 95;

        value = isLight ? 0 : 255;
      } else {
        const brightness =
          red * 0.299 +
          green * 0.587 +
          blue * 0.114;

        value =
          brightness >= 165
            ? 0
            : 255;
      }

      pixels[index] = value;
      pixels[index + 1] = value;
      pixels[index + 2] = value;
      pixels[index + 3] = 255;
    }

    context.putImageData(
      data,
      padding,
      padding
    );

    return canvas;
  }

  /* =====================================================
     認識候補の表示
  ===================================================== */

  function renderCandidates() {
    candidatesElement.innerHTML = "";

    for (let index = 0; index < 3; index++) {
      const item = recognized[index];

      const card =
        document.createElement("div");

      card.className = "ocr-candidate";

      const title =
        document.createElement("label");

      title.textContent =
        "集結 " + (index + 1);

      const grid =
        document.createElement("div");

      grid.className =
        "ocr-candidate-grid";

      const timeGroup =
        document.createElement("div");

      const timeLabel =
        document.createElement("label");

      timeLabel.textContent =
        "残り時間（時:分:秒）";

      const timeInput =
        document.createElement("input");

      timeInput.type = "text";
      timeInput.inputMode = "numeric";

      timeInput.dataset.ocrTime =
        String(index);

      timeInput.value =
        item && item.seconds !== null
          ? formatSeconds(item.seconds)
          : "";

      timeInput.placeholder =
        "未認識・必要なら手入力";

      const modeGroup =
        document.createElement("div");

      const modeLabel =
        document.createElement("label");

      modeLabel.textContent =
        "スクショ時点の状態";

      const modeSelect =
        document.createElement("select");

      modeSelect.dataset.ocrMode =
        String(index);

      [
        ["rally", "集結中"],
        ["march", "行軍中"]
      ].forEach(([value, label]) => {
        const option =
          document.createElement("option");

        option.value = value;
        option.textContent = label;

        modeSelect.appendChild(option);
      });

      timeGroup.append(
        timeLabel,
        timeInput
      );

      modeGroup.append(
        modeLabel,
        modeSelect
      );

      grid.append(
        timeGroup,
        modeGroup
      );

      card.append(
        title,
        grid
      );

      candidatesElement.appendChild(card);
    }

    setImportEnabled(true);
  }

  /* =====================================================
     スクショ選択
  ===================================================== */

  imageInput.addEventListener(
    "change",
    () => {
      const file =
        imageInput.files?.[0];

      if (!file) return;

      /*
       * ファイルの更新日時は
       * 実際の撮影時刻と異なる場合がある。
       * 必ずユーザーが確認する。
       */
      captureInput.value =
        formatLocalDate(
          file.lastModified || Date.now()
        );

      recognized = [];
      candidatesElement.innerHTML = "";

      if (rawElement) {
        rawElement.textContent = "";
      }

      setImportEnabled(false);

      if (replaceExistingInput?.checked) {
        automaticFlow = true;
        setStatus(
          "自動で読み取っています…"
        );
        readButton.click();
      } else {
        automaticFlow = false;
        setStatus(
          "撮影時刻を確認してから認識してください。"
        );
      }
    }
  );

  nextScreenshotButton?.addEventListener(
    "click",
    () => {
      imageInput.value = "";
      imageInput.click();
    }
  );

  /* =====================================================
     OCR認識
  ===================================================== */

  readButton.addEventListener(
    "click",
    async () => {
      if (reading) return;

      const file =
        imageInput.files?.[0];

      if (!file) {
        setStatus(
          "先にスクショを選択してください。"
        );
        return;
      }

      if (!window.Tesseract) {
        setStatus(
          "OCRライブラリを読み込めませんでした。"
        );
        return;
      }

      reading = true;
      readButton.disabled = true;

      recognized = [];
      candidatesElement.innerHTML = "";

      if (rawElement) {
        rawElement.textContent = "";
      }

      setImportEnabled(false);

      let worker = null;

      try {
        setStatus(
          "画像を読み込んでいます…"
        );

        const image =
          await loadImage(file);

        worker =
          await window.Tesseract.createWorker(
            "eng"
          );

        await worker.setParameters({
          tessedit_char_whitelist:
            "0123456789:",
          tessedit_pageseg_mode: "7"
        });

        const logs = [];

        for (
          let rowIndex = 0;
          rowIndex < rows.length;
          rowIndex++
        ) {
          setStatus(
            "時間を認識中… " +
            (rowIndex + 1) +
            "/3"
          );

          const attempts = [];
          const validResults = [];

          for (
            const horizontal of horizontalAreas
          ) {
            for (
              const variant of [
                "original",
                "white",
                "contrast"
              ]
            ) {
              const canvas = makeCrop(
                image,
                rows[rowIndex],
                horizontal,
                variant
              );

              const result =
                await worker.recognize(
                  canvas
                );

              const text = String(
                result.data.text || ""
              ).trim();

              const seconds =
                parseTime(text);

              const confidence = Number(
                result.data.confidence || 0
              );

              attempts.push(
                variant +
                " / x=" +
                horizontal.x +
                ": " +
                (text || "(空欄)")
              );

              if (seconds !== null) {
                validResults.push({
                  seconds,
                  confidence
                });
              }
            }
          }

          /*
           * 複数パターンで一致した
           * 時間を優先する。
           */
          const groups = new Map();

          for (const result of validResults) {
            const key = result.seconds;

            if (!groups.has(key)) {
              groups.set(key, {
                seconds: key,
                count: 0,
                confidence: 0
              });
            }

            const group = groups.get(key);

            group.count++;

            group.confidence +=
              result.confidence;
          }

          const sorted = Array.from(
            groups.values()
          ).sort((a, b) => {
            if (b.count !== a.count) {
              return b.count - a.count;
            }

            return (
              b.confidence -
              a.confidence
            );
          });

          const best =
            sorted.length > 0
              ? sorted[0]
              : null;

          recognized.push({
            position: rowIndex + 1,
            seconds: best
              ? best.seconds
              : null
          });

          logs.push(
            "集結 " +
            (rowIndex + 1) +
            "\n" +
            attempts.join("\n") +
            "\n採用: " +
            (
              best
                ? formatSeconds(
                    best.seconds
                  )
                : "未認識"
            )
          );
        }

        if (rawElement) {
          rawElement.textContent =
            logs.join("\n\n");
        }

        renderCandidates();

        const successCount =
          recognized.filter(
            item =>
              item.seconds !== null
          ).length;

        if (successCount > 0) {
          setStatus(
            successCount +
            "件を認識しました。時間と撮影時刻を確認してください。"
          );

          if (
            automaticFlow &&
            replaceExistingInput?.checked
          ) {
            setStatus(
              successCount +
              "件を認識しました。カードを自動更新しています…"
            );
            importButton.click();
          }
        } else {
          automaticFlow = false;
          setStatus(
            "自動認識できませんでした。下の欄から手入力できます。"
          );
        }

      } catch (error) {
        console.error(error);

        setStatus(
          "OCRエラー：" +
          error.message +
          "。必要なら手入力してください。"
        );

        recognized = [
          { position: 1, seconds: null },
          { position: 2, seconds: null },
          { position: 3, seconds: null }
        ];

        renderCandidates();

      } finally {
        if (worker) {
          try {
            await worker.terminate();
          } catch (error) {
            console.warn(error);
          }
        }

        reading = false;
        readButton.disabled = false;
      }
    }
  );

  /* =====================================================
     集結カードへ追加
  ===================================================== */

  importButton.addEventListener(
    "click",
    () => {
      if (importing) return;

      importing = true;

      try {
        const capturedAt = new Date(
          captureInput.value
        ).getTime();

        if (
          !captureInput.value ||
          !Number.isFinite(capturedAt)
        ) {
          throw new Error(
            "撮影時刻を確認してください。"
          );
        }

        if (
          capturedAt > Date.now() + 2000
        ) {
          throw new Error(
            "撮影時刻が未来になっています。"
          );
        }

        const items = [];
        let expiredCount = 0;

        for (
          let index = 0;
          index < 3;
          index++
        ) {
          const timeInput =
            candidatesElement.querySelector(
              '[data-ocr-time="' +
              index +
              '"]'
            );

          const modeInput =
            candidatesElement.querySelector(
              '[data-ocr-mode="' +
              index +
              '"]'
            );

          const value =
            timeInput?.value.trim() || "";

          if (!value) continue;

          const seconds =
            parseManualTime(value);

          if (seconds === null) {
            throw new Error(
              "集結 " +
              (index + 1) +
              " の時間形式が正しくありません。"
            );
          }

          /*
           * ここが今回の重要な変更。
           *
           * 残り時間ではなく、
           * スクショ撮影時点から
           * 集結終了の絶対時刻を計算する。
           */
          const deadline =
            capturedAt +
            seconds * 1000;

          
    
          // 期限切れでもOCR集結を取り込む
          if (deadline <= Date.now()) {
            expiredCount++;
          }

          items.push({
            position: index + 1,
            deadline,
            capturedAt,
            ocrSeconds: seconds,
            mode:
              modeInput?.value === "march"
                ? "march"
                : "rally"
          });
        }

        if (items.length === 0) {
          throw new Error(
            "取り込める集結がありません。OCRの認識結果を確認してください。"
          );
        }

        const list = get("rallyCardList");

        if (!list) {
          throw new Error(
            "集結カード一覧が見つかりません。"
          );
        }

        const shouldReplace =
          replaceExistingInput?.checked !== false;

        const existingOcrCards = shouldReplace
          ? Array.from(
              list.querySelectorAll(".rally-card")
            ).filter(isOcrCard)
          : [];

        const inheritedSettings = new Map(
          existingOcrCards.map((card, index) => [
            getOcrSlot(card, index),
            captureEnemySettings(card)
          ])
        );

        const starterCards = shouldReplace
          ? Array.from(
              list.querySelectorAll(".rally-card")
            ).filter(isEmptyStarterCard)
          : [];

        const newCards = [];
        let inheritedCount = 0;

        for (const item of items) {
          const card = createRallyCard();
          newCards.push(card);

          card.dataset.ocrSource = "true";
          card.dataset.ocrSlot =
            String(item.position);

          const nameInput =
            card.querySelector(".rally-name-input");

          if (nameInput) {
            nameInput.value =
              "OCR集結 " + item.position;
          }

          if (
            applyEnemySettings(
              card,
              inheritedSettings.get(item.position)
            )
          ) {
            inheritedCount++;
          }

          const modeButton =
            card.querySelector(
              '[data-card-mode="' +
              item.mode +
              '"]'
            );

          if (modeButton) {
            modeButton.click();
          }

          const minutesInput =
            card.querySelector(
              ".remaining-minutes-input"
            );

          const secondsInput =
            card.querySelector(
              ".remaining-seconds-input"
            );

          if (!minutesInput || !secondsInput) {
            throw new Error(
              "集結カードの時間入力欄が見つかりません。"
            );
          }

          // OCRで読んだ撮影時点の残り時間を保持
          // 期限切れでも0秒にしない
          setMinuteSecondInputs(
            item.ocrSeconds,
            minutesInput,
            secondsInput
          );

          // 計算基準の絶対時刻を固定
          setDeadline(card, item.deadline);

          card.dataset.ocrCapturedAt =
            String(item.capturedAt);

          card.dataset.ocrOriginalSeconds =
            String(item.ocrSeconds);

          // 以前の計算結果があれば消す
          card.dataset.enemyDeparture = "";
          card.dataset.enemyArrival = "";
          card.dataset.myDeparture = "";
          card.dataset.myArrival = "";
          card.dataset.actualDeparture = "";

          // 撮影時刻と基準時刻を確認できる表示
          let info = card.querySelector(
            ".ocr-fixed-time-info"
          );

          if (!info) {
            info = document.createElement("div");
            info.className = "ocr-fixed-time-info";

            info.style.cssText =
              "padding:10px;margin:8px 0;" +
              "border-radius:8px;" +
              "background:rgba(80,140,255,.12);" +
              "font-size:13px;line-height:1.7;";

            card.prepend(info);
          }

          const timeText = timestamp =>
            new Date(timestamp).toLocaleTimeString(
              "ja-JP",
              { hour12: false }
            );

          info.textContent =
            "📸 撮影時刻：" +
            timeText(item.capturedAt) +
            " ｜ OCR残り：" +
            Math.floor(item.ocrSeconds / 60) +
            "分" +
            (item.ocrSeconds % 60) +
            "秒" +
            " ｜ 固定基準：" +
            timeText(item.deadline) +
            (item.deadline <= Date.now()
              ? " ｜ 期限切れ・検証可能"
              : "");
        }

        if (shouldReplace) {
          [...existingOcrCards, ...starterCards]
            .filter(card => !newCards.includes(card))
            .forEach(card => card.remove());

          updateRallyCardNumbers();
          analyzeArrivalGaps();
        }

        saveAllData();

        let message =
          items.length +
          (shouldReplace
            ? "件のOCRカードを更新しました。"
            : "件のOCR集結を追加しました。") +
          "\n撮影時刻とOCR残り時間を固定しました。";

        if (inheritedCount > 0) {
          message +=
            "\n相手の行軍設定を" +
            inheritedCount +
            "件引き継ぎました。";
        }

        if (expiredCount > 0) {
          message +=
            "\n期限切れ" +
            expiredCount +
            "件も計算できます。";
        }

        const wasAutomatic = automaticFlow;

        setStatus(
          wasAutomatic
            ? message.replace(/\n/g, " ") +
              " 次回は「次のスクショ」を押すだけです。"
            : message.replace(/\n/g, " ")
        );

        setImportEnabled(false);

        if (!wasAutomatic) {
          window.alert(message);
        }

        automaticFlow = false;
        imageInput.value = "";

        list.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });

      } catch (error) {
        console.error(error);
        automaticFlow = false;

        const message =
          "取り込みエラー：" +
          error.message;

        setStatus(message);
        window.alert(message);

      } finally {
        importing = false;
      }
    }
  );

  setImportEnabled(false);

  console.info(
    "WOS OCR Ver.4.0: 撮影時刻・残り時間保持"
  );

})();



/* =========================================================
   Ver.4.1
   OCR固定時刻・期限切れ検証対応
========================================================= */

(() => {
  "use strict";

  const list = document.getElementById(
    "rallyCardList"
  );

  if (!list) return;

  const originalCountdown =
    updateCardCountdown;

  function validTime(value) {
    if (value === undefined ||
        value === null ||
        value === "") {
      return null;
    }

    const number = Number(value);

    return Number.isFinite(number)
      ? number
      : null;
  }

  function getFixedBase(card) {
    // 最優先：OCR撮影時刻と元の残り時間
    const captured = validTime(
      card.dataset.ocrCapturedAt
    );

    const seconds = validTime(
      card.dataset.ocrOriginalSeconds
    );

    if (captured !== null &&
        seconds !== null) {
      const base =
        captured + seconds * 1000;

      card.dataset.ocrDeadline =
        String(base);

      card.dataset.ocrFixed = "true";

      return base;
    }

    // 従来の固定時刻
    return validTime(
      card.dataset.ocrDeadline
    );
  }

  function formatTime(timestamp) {
    return new Date(timestamp)
      .toLocaleTimeString("ja-JP", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
  }

  function calculateFixed(card) {
    const myMarch =
      getMyEffectiveMarchSeconds();

    const enemyMarch =
      getEnemyMarchSeconds(card);

    const delay =
      parseNumber(insertDelayInput.value);

    const correction =
      parseNumber(tapCorrectionInput.value);

    if (!Number.isFinite(myMarch) ||
        myMarch <= 0) {
      setResultMessage(
        card,
        "自分の行軍時間を入力してください。",
        "danger"
      );
      return;
    }

    if (!Number.isFinite(enemyMarch) ||
        enemyMarch <= 0) {
      setResultMessage(
        card,
        "相手の行軍時間を入力してください。",
        "danger"
      );
      return;
    }

    if (!Number.isFinite(delay) ||
        delay < 0 ||
        !Number.isFinite(correction)) {
      setResultMessage(
        card,
        "補正値を確認してください。",
        "danger"
      );
      return;
    }

    let base = getFixedBase(card);

    if (base === null) {
      // OCRカードの固定情報が欠けていたら、
      // 現在時刻で勝手に代用しない
      const isOcr =
        card.dataset.ocrCapturedAt !==
          undefined ||
        card.dataset.ocrOriginalSeconds !==
          undefined ||
        card.querySelector(
          ".rally-name-input"
        )?.value.startsWith("OCR集結");

      if (isOcr) {
        setResultMessage(
          card,
          "OCR撮影時刻がありません。スクショを再取り込みしてください。",
          "danger"
        );
        return;
      }

      // 手動カードは初回だけ時刻を確定
      const remaining =
        getMinuteSecondValue(
          card.querySelector(
            ".remaining-minutes-input"
          ),
          card.querySelector(
            ".remaining-seconds-input"
          )
        );

      if (!Number.isFinite(remaining) ||
          remaining < 0) {
        setResultMessage(
          card,
          "残り時間を確認してください。",
          "danger"
        );
        return;
      }

      base =
        Date.now() + remaining * 1000;

      card.dataset.ocrDeadline =
        String(base);

      card.dataset.ocrFixed = "true";
    }

    const isMarch =
      card.dataset.cardMode === "march";

    const enemyDeparture = isMarch
      ? base - enemyMarch * 1000
      : base;

    const enemyArrival = isMarch
      ? base
      : base + enemyMarch * 1000;

    const myArrival =
      enemyArrival + delay * 1000;

    const myDeparture =
      myArrival -
      myMarch * 1000 +
      correction * 1000;

    card.dataset.capturedTimestamp =
      card.dataset.ocrCapturedAt ||
      String(base);

    card.dataset.enemyDeparture =
      String(enemyDeparture);

    card.dataset.enemyArrival =
      String(enemyArrival);

    card.dataset.myArrival =
      String(myArrival);

    card.dataset.myDeparture =
      String(myDeparture);

    card.dataset.actualDeparture = "";

    const expired =
      myDeparture < Date.now() - 3000;

    // 過去の出撃予定では通知を鳴らさない
    card.dataset.alerted =
      expired ? "true" : "false";

    card.classList.remove(
      "card-ready",
      "card-fired"
    );

    displayRallyCardResult(card);
    clearAccelerationResult(card);

    if (expired) {
      const countdown =
        card.querySelector(
          ".countdown-result"
        );

      if (countdown) {
        countdown.textContent =
          "期限切れ（検証用）";
      }

      setResultMessage(
        card,
        "過去の予定時刻です。着弾時刻を確認できます。",
        "warning"
      );
    } else {
      originalCountdown(card);
    }

    // 固定時刻の確認表示
    let info = card.querySelector(
      ".ocr-fixed-time-info"
    );

    if (info) {
      const captured = validTime(
        card.dataset.ocrCapturedAt
      );

      const original = validTime(
        card.dataset.ocrOriginalSeconds
      );

      let message = "";

      if (captured !== null) {
        message +=
          "📸 撮影：" +
          formatTime(captured) +
          " ｜ ";
      }

      if (original !== null) {
        message +=
          "OCR残り：" +
          Math.floor(original / 60) +
          "分" +
          (original % 60) +
          "秒 ｜ ";
      }

      info.textContent =
        message +
        "固定基準：" +
        formatTime(base) +
        " ｜ 着弾：" +
        formatTime(enemyArrival);
    }

    saveAllData();
  }

  // 過去の検証カードでは
  // 定期更新時も出撃通知を出さない
  updateCardCountdown = function(card) {
    const departure = validTime(
      card.dataset.myDeparture
    );

    if (departure !== null &&
        departure < Date.now() - 3000) {

      card.dataset.alerted = "true";

      const countdown =
        card.querySelector(
          ".countdown-result"
        );

      if (countdown) {
        countdown.textContent =
          "期限切れ（検証用）";
      }

      return;
    }

    return originalCountdown(card);
  };

  // 旧ボタン処理より先に固定計算する
  list.addEventListener(
    "click",
    event => {
      const button =
        event.target.closest(
          ".capture-calculate-button"
        );

      if (!button ||
          !list.contains(button)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      const card =
        button.closest(".rally-card");

      if (!card) return;

      prepareAudio();
      calculateFixed(card);
    },
    true
  );

  console.info(
    "WOS Ver.4.1: OCR固定・期限切れ検証"
  );
})();
