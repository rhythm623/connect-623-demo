
(function () {
  "use strict";

  // CONNECT 623 v0.8.2
  // Smart Availability Edition

  const key = "connect623_smart_availability_v070";
  const calendar = document.getElementById("weeklyAvailability");

  if (!calendar) return;

  const Time = window.Connect623Time;
  let exceptions = [];
  let editingDate = null;
  let storageReadable = true;
  let lastStoredSchedule=null;

  try {
    lastStoredSchedule=localStorage.getItem(key);
    const saved = JSON.parse(lastStoredSchedule || "[]");

    if (!Array.isArray(saved)) {
      throw new Error("Invalid schedule data.");
    }

    exceptions = saved;
  } catch (error) {
    storageReadable = false;
    console.warn("Availability restore failed.", error);
  }

  const panel = document.createElement("div");
  panel.className = "profile-panel";

  panel.innerHTML = `
    <h2>Smart Availability Calendar</h2>

    <p>Manage temporary schedule changes,
    vacations and unavailable dates.</p>

    <label for="smartDate">
      Select Date <span style="color:#ff7777">*</span>
    </label>

    <input id="smartDate" type="date">

    <label for="smartType">Availability Type</label>

    <select id="smartType">
      <option value="unavailable">Unavailable / Blackout</option>
      <option value="available">Special Availability</option>
    </select>

    <div id="smartTimes" hidden>
      <label>Available Time Slots</label>

      <p><em>(This is where you input the days and times
      that you are available to substitute.)</em></p>

      <div id="smartSlots"></div>

      <button type="button" id="smartAddSlot"
        class="secondary">+ Add Time Slot</button>

      <div id="smartTimeline"></div>
    </div>

    <label for="smartReason">Optional Note</label>

    <input id="smartReason" maxlength="150"
      placeholder="Vacation, event, schedule change">

    <button type="button" id="smartSave">
      Save Date Exception
    </button>

    <button type="button" id="smartCancel"
      class="secondary" hidden>
      Cancel Editing
    </button>

    <p id="smartFeedback" role="status"
      style="color:#a6efba"></p>

    <h3>My Schedule Exceptions</h3>

    <div id="smartList"></div>

    <p class="profile-note">
      Date-specific availability overrides
      your regular weekly schedule.
      Changes are saved on this device only.
      Use fictional test information.
    </p>
  `;

  calendar.after(panel);

  const get = id => document.getElementById(id);

  const style = document.createElement("style");

  style.textContent = `
    .smart-timeline {
      margin: 16px 0;
      padding: 12px;
      border: 1px solid #365775;
      border-radius: 12px;
      background: #09192b;
    }

    .smart-timeline-bar {
      display: flex;
      width: 100%;
      min-height: 44px;
      overflow: hidden;
      border-radius: 8px;
    }

    .smart-timeline-segment {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
      overflow: hidden;
      font-size: 11px;
      color: white;
      text-align: center;
    }

    .smart-timeline-available {
      background: #237647;
    }

    .smart-timeline-break {
      background: #646b75;
    }

    .smart-timeline-range {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin-top: 6px;
    }

    .smart-timeline-detail {
      font-size: 13px;
      margin: 6px 0;
    }
  `;

  document.head.appendChild(style);

  function minutes(value) {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  }

  function durationLabel(total) {
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    const parts = [];

    if (hours) {
      parts.push(hours + (hours === 1 ? " hour" : " hours"));
    }

    if (mins) {
      parts.push(mins + (mins === 1 ? " minute" : " minutes"));
    }

    return parts.join(" ") || "0 minutes";
  }

  function readSlots() {
    return Array.from(
      get("smartSlots").querySelectorAll(".time-slot")
    ).map(row => ({
      start: row.querySelector(".smart-start").value,
      end: row.querySelector(".smart-end").value
    })).sort((a, b) => a.start.localeCompare(b.start));
  }

  function validSlots(slots) {
    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (!slots.length) return false;

    return slots.every((slot, i) =>
      validTime.test(slot.start) &&
      validTime.test(slot.end) &&
      slot.end > slot.start &&
      (i === 0 || slot.start >= slots[i - 1].end)
    );
  }

  function renderTimeline(target, slots) {
    target.replaceChildren();

    const ordered = slots.slice().sort(
      (a, b) => a.start.localeCompare(b.start)
    );

    if (!validSlots(ordered)) {
      target.textContent =
        "Enter valid, non-overlapping time slots to see your timeline.";
      return;
    }

    const timeline = document.createElement("div");
    timeline.className = "smart-timeline";

    const heading = document.createElement("h3");
    heading.textContent = "Subbing Availability Timeline";

    const bar = document.createElement("div");
    bar.className = "smart-timeline-bar";

    const segments = [];

    let totalAvailable = 0;
    let totalBreak = 0;

    ordered.forEach((slot, i) => {
      if (i > 0) {
        const previous = ordered[i - 1];

        const gap =
          minutes(slot.start) - minutes(previous.end);

        if (gap > 0) {
          segments.push({
            start: previous.end,
            end: slot.start,
            duration: gap,
            available: false
          });

          totalBreak += gap;
        }
      }

      const length =
        minutes(slot.end) - minutes(slot.start);

      segments.push({
        start: slot.start,
        end: slot.end,
        duration: length,
        available: true
      });

      totalAvailable += length;
    });

    const total = totalAvailable + totalBreak;

    segments.forEach(segment => {
      const block = document.createElement("div");

      block.className =
        "smart-timeline-segment " +
        (segment.available
          ? "smart-timeline-available"
          : "smart-timeline-break");

      block.style.flex =
        segment.duration + " 1 0px";

      const label = segment.available
        ? "Subbing Availability"
        : "Break";

      const description =
        Time.formatTime(segment.start) + " - " +
        Time.formatTime(segment.end) + " | " + label;

      block.title = description;
      block.setAttribute("aria-label", description);

      if (segment.duration / total >= 0.12) {
        block.textContent = label;
      }

      bar.appendChild(block);
    });

    const range = document.createElement("div");
    range.className = "smart-timeline-range";

    const first = document.createElement("span");
    first.textContent = Time.formatTime(ordered[0].start);

    const last = document.createElement("span");

    last.textContent = Time.formatTime(
      ordered[ordered.length - 1].end
    );

    range.append(first, last);

    timeline.append(heading, bar, range);

    segments.forEach(segment => {
      const detail = document.createElement("p");
      detail.className = "smart-timeline-detail";

      detail.style.color = segment.available
        ? "#a6efba"
        : "#c5cbd3";

      detail.textContent =
        Time.formatTime(segment.start) + " - " +
        Time.formatTime(segment.end) + " | " +
        (segment.available
          ? "Subbing Availability"
          : "Break");

      timeline.appendChild(detail);
    });

    const availableSummary = document.createElement("p");

    availableSummary.style.color = "#a6efba";

    availableSummary.textContent =
      "Total Subbing Availability: " +
      durationLabel(totalAvailable);

    const breakSummary = document.createElement("p");

    breakSummary.textContent =
      "Total Break: " + durationLabel(totalBreak);

    timeline.append(availableSummary, breakSummary);
    target.appendChild(timeline);
  }

  function updateTimeline() {
    const target = get("smartTimeline");

    if (get("smartType").value !== "available") {
      target.replaceChildren();
      return;
    }

    renderTimeline(target, readSlots());
  }

  function refreshDate() {
    get("smartDate").dispatchEvent(
      new Event("connect-date-refresh")
    );
  }

  function addSlot(
    start = "09:00",
    end = "17:00",
    protectedSlot = false
  ) {
    const row = document.createElement("div");
    row.className = "time-slot";

    row.innerHTML = `
      <label>From <span style="color:#ff7777">*</span></label>
      <input type="time" class="smart-start">

      <label>Until <span style="color:#ff7777">*</span></label>
      <input type="time" class="smart-end">

      <button type="button" class="secondary">
        Remove Time Slot
      </button>
    `;

    const startInput = row.querySelector(".smart-start");
    const endInput = row.querySelector(".smart-end");
    const removeButton = row.querySelector("button");

    startInput.value = start;
    endInput.value = end;

    removeButton.onclick = () => {
      if (Time.isLocked(startInput) ||
          Time.isLocked(endInput)) {
        if (!confirm("Remove this confirmed time slot?")) {
          return;
        }
      }

      row.remove();
      updateTimeline();
    };

    get("smartSlots").appendChild(row);

    Time.enhanceAll(row);

    if (protectedSlot) {
      Time.lock(startInput);
      Time.lock(endInput);
    }

    row.addEventListener("change", updateTimeline);

    updateTimeline();
  }

  Time.enhanceAll(panel);

  get("smartAddSlot").onclick = () => addSlot();

  get("smartType").onchange = function () {
    const available = this.value === "available";

    get("smartTimes").hidden = !available;

    if (available && !get("smartSlots").children.length) {
      addSlot();
    }

    updateTimeline();
  };

  function persist(next) {
    if (!storageReadable) {
      alert("Saved schedule data could not be read. Existing data will not be overwritten.");
      return false;
    }

    try {
      if(!window.connect623DemoProfileIsCurrent?.()||localStorage.getItem(key)!==lastStoredSchedule){
        alert("Save the current demo teacher profile first, or reload if profile/schedule changed in another tab.");return false;
      }
      const nextRaw=JSON.stringify(next);
      localStorage.setItem(key,nextRaw);
      lastStoredSchedule=nextRaw;
      exceptions = next;
      render();

      return true;
    } catch (error) {
      alert("Unable to save schedule changes.");
      return false;
    }
  }

  function resetEditor() {
    editingDate = null;

    get("smartDate").value = "";
    refreshDate();

    get("smartReason").value = "";
    get("smartType").value = "unavailable";

    get("smartSlots").replaceChildren();

    get("smartCancel").hidden = true;
    get("smartSave").textContent = "Save Date Exception";

    get("smartType").onchange();
  }

  get("smartCancel").onclick = () => {
    resetEditor();
    get("smartFeedback").textContent = "Editing cancelled.";
  };

  function render() {
    const list = get("smartList");

    list.replaceChildren();

    if (!exceptions.length) {
      list.textContent = "No schedule exceptions added.";
      return;
    }

    exceptions.slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach(item => {
        const card = document.createElement("div");
        card.className = "availability-day";

        const heading = document.createElement("h3");
        heading.textContent = item.date;

        const status = document.createElement("p");

        status.textContent =
          item.type === "unavailable"
            ? "UNAVAILABLE"
            : "SPECIAL AVAILABILITY";

        status.style.color =
          item.type === "unavailable"
            ? "#ff9999"
            : "#a6efba";

        card.append(heading, status);

        if (item.type === "available") {
          const timeline = document.createElement("div");

          card.appendChild(timeline);

          renderTimeline(timeline, item.slots || []);
        }

        if (item.reason) {
          const note = document.createElement("p");
          note.textContent = item.reason;
          card.appendChild(note);
        }

        const savedStatus = document.createElement("p");

        savedStatus.style.color = "#a6efba";
        savedStatus.textContent = "Saved schedule exception";

        card.appendChild(savedStatus);

        const edit = document.createElement("button");

        edit.type = "button";
        edit.textContent = "Edit Exception";

        edit.onclick = () => {
          editingDate = item.date;

          get("smartFeedback").textContent = "";

          get("smartDate").value = item.date;
          refreshDate();
          Time.lock(get("smartDate"));

          get("smartType").value = item.type;
          get("smartReason").value = item.reason || "";

          get("smartSlots").replaceChildren();

          (item.slots || []).forEach(slot => {
            addSlot(slot.start, slot.end, true);
          });

          get("smartType").onchange();

          get("smartSave").textContent =
            "Save Updated Exception";

          get("smartCancel").hidden = false;

          get("smartDate").scrollIntoView({
            block: "center"
          });
        };

        card.appendChild(edit);

        const remove = document.createElement("button");

        remove.type = "button";
        remove.className = "secondary";
        remove.textContent = "Remove Exception";

        remove.onclick = () => {
          if (!confirm("Remove this schedule exception?")) {
            return;
          }

          const next = exceptions.filter(
            entry => entry.date !== item.date
          );

          if (!persist(next)) return;

          if (editingDate === item.date) {
            resetEditor();
          }

          get("smartFeedback").textContent =
            "Schedule exception removed.";
        };

        card.appendChild(remove);
        list.appendChild(card);
      });
  }

  get("smartSave").onclick = function () {
    get("smartFeedback").textContent = "";

    const date = get("smartDate").value;
    const type = get("smartType").value;
    const reason = get("smartReason").value.trim();

    if (!date || !get("smartDate").checkValidity()) {
      alert("Please select a valid date.");
      return;
    }

    let slots = [];

    if (type === "available") {
      slots = readSlots();

      if (!slots.length) {
        alert("Please add at least one available time slot.");
        return;
      }

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];

        if (!slot.start || !slot.end ||
            slot.end <= slot.start) {
          alert("End time must be after start time.");
          return;
        }

        if (i > 0 && slot.start < slots[i - 1].end) {
          alert("Time slots cannot overlap.");
          return;
        }
      }

      if (!validSlots(slots)) {
        alert("Please enter valid time slots.");
        return;
      }
    }

    if (exceptions.some(item =>
      item.date === date && item.date !== editingDate
    )) {
      if (!confirm("Replace the existing exception for this date?")) {
        return;
      }
    }

    const next = exceptions.filter(item =>
      item.date !== date &&
      item.date !== editingDate
    );

    next.push({
      date,
      type,
      reason,
      slots
    });

    if (!persist(next)) return;

    resetEditor();

    get("smartFeedback").textContent =
      "Congratulations! Your schedule exception was successfully saved.";

    alert("Schedule exception saved.");
  };

  // Keep calendar and both portal matching checks consistent.
  window.connect623IsAvailable = window.Connect623Matching.isAvailable;

  window.connect623GetDateExceptions = function () {
    return JSON.parse(JSON.stringify(exceptions));
  };

  const clearButton = Array.from(
    document.querySelectorAll("#dashboard button")
  ).find(button =>
    button.textContent === "Clear Saved Demo Profile"
  );

  if (clearButton) {
    clearButton.addEventListener("click", event => {
      event.stopImmediatePropagation();

      if (!confirm(
        "Clear your saved profile and schedule exceptions?"
      )) return;

      try {
        if(!window.connect623DemoProfileIsCurrent?.()||localStorage.getItem(key)!==lastStoredSchedule){
          alert("Saved profile or schedule changed or is unavailable. Reload before clearing.");return;
        }
        localStorage.removeItem(key);

        localStorage.removeItem(
          "connect623_teacher_profile_v060"
        );

        window.location.reload();
      } catch (error) {
        alert("Unable to clear saved information.");
      }
    }, true);
  }

  render();

  document.querySelectorAll("footer p").forEach(p => {
    if (p.textContent.includes("Development Preview v")) {
      p.textContent =
        "Development Preview v0.9.0 — Professional Conduct Development Preview";
    }
  });

})();
