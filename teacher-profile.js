(function () {
  "use strict";

  // CONNECT 623 v0.8.2
  // Teacher Profile Edition

  const storageKey = "connect623_teacher_profile_v060";
  const form = document.getElementById("teacherForm");

  if (!form) return;

  const fields = [
    "teacherName", "email", "city", "state",
    "zip", "genres", "experience", "rate",
    "radius", "availability", "biography",
    "headshot", "portfolioPhotos",
    "portfolioVideos", "resumeLink"
  ];

  const days = [
    "Sunday", "Monday", "Tuesday",
    "Wednesday", "Thursday", "Friday",
    "Saturday"
  ];

  const style = document.createElement("style");

  style.textContent = `
    .profile-panel {
      background: #102039;
      border: 1px solid #526d91;
      border-radius: 14px;
      padding: 16px;
      margin: 20px 0;
    }

    .availability-day {
      border: 1px solid #405575;
      border-radius: 12px;
      padding: 12px;
      margin: 12px 0;
    }

    .time-slot {
      background: #0b1424;
      border-radius: 10px;
      padding: 12px;
      margin: 10px 0;
    }

    .time-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .time-grid input {
      width: 100%;
      min-width: 0;
    }

    .remove-slot {
      background: #71313b;
    }

    .profile-heading {
      color: #bdd7ff;
      margin-top: 0;
    }

    .profile-note {
      color: #b7c9dc;
      font-size: 13px;
    }
  `;

  document.head.appendChild(style);

  const panel = document.createElement("div");

  panel.className = "profile-panel";

  panel.innerHTML = `
    <h2 class="profile-heading">
      Professional Teacher Profile
    </h2>

    <label for="biography">
      Professional Biography
    </label>

    <textarea id="biography"
      maxlength="2000"
      placeholder="Describe your teaching background, training, accomplishments and teaching philosophy.">
    </textarea>

    <h2>My Professional Portfolio</h2>

    <p class="profile-note">
      Add demonstration portfolio links.
      Files are not uploaded to CONNECT 623.
      Use fictional test information only.
    </p>

    <label for="headshot">
      Professional Headshot URL
    </label>

    <input id="headshot" type="url"
      placeholder="https://example.com/headshot">

    <label for="portfolioPhotos">
      Portfolio Photo Links
    </label>

    <textarea id="portfolioPhotos"
      placeholder="Enter one HTTPS photo link per line"></textarea>

    <label for="portfolioVideos">
      Dance and Teaching Video Links
    </label>

    <textarea id="portfolioVideos"
      placeholder="Enter one HTTPS video link per line"></textarea>

    <label for="resumeLink">
      Professional Resume URL
    </label>

    <input id="resumeLink" type="url"
      placeholder="https://example.com/resume">

    <button type="button" id="saveTeacherProfile">Save Teacher Profile</button>
    <p id="profileSaved" role="status"></p>
    <h2>My Availability Calendar</h2>

    <p>
      <em>(This is where you input the days and times that you are available to substitute.)</em>
    </p>

    <p class="profile-note">
      Days without time slots are considered
      unavailable. This is a recurring weekly
      schedule in your local time.
    </p>

    <div id="weeklyAvailability"></div>
    <button type="button" id="saveSubbingAvailability">Save Your Subbing Availabilities</button>
    <p id="availabilitySaved" role="status"></p>

    <p class="warning">
      Demo profiles are saved in this browser
      only. They are not shared with studios
      or other teachers. Do not enter private
      or sensitive information.
    </p>
  `;

  const submitButton =
    form.querySelector('button[type="submit"]');

  form.insertBefore(panel, submitButton);
  submitButton.hidden = true;
  const general = form.querySelector('label[for="availability"]');
  if (general) {
    const note = document.createElement("em");
    note.textContent = " (This is where you input the days and times that you are available to substitute.)";
    general.appendChild(note);
  }
  let savedProfile = null;
  let storageReadable = true;
  let lastStoredProfile = null;

  function addSlot(container, start, end) {

    const slot = document.createElement("div");
    slot.className = "time-slot";

    slot.innerHTML = `
      <div class="time-grid">
        <div>
          <label>Available From
            <input class="slot-start"
              type="time" required>
          </label>
        </div>
        <div>
          <label>Available Until
            <input class="slot-end"
              type="time" required>
          </label>
        </div>
      </div>

      <button type="button"
        class="remove-slot">
        Remove Time Slot
      </button>
    `;

    slot.querySelector(".slot-start").value =
      start || "09:00";

    slot.querySelector(".slot-end").value =
      end || "17:00";

    slot.querySelector(".remove-slot")
      .addEventListener("click", function () {
        slot.remove();
        renderTimeline(container);
      });

    container.appendChild(slot);

if (window.Connect623Time) {
  window.Connect623Time.enhanceAll(slot);
}
    slot.addEventListener("change", () => renderTimeline(container));
    renderTimeline(container);
  }

  function renderTimeline(container) {
    let preview = container.querySelector(".availability-timeline");
    if (!preview) {
      preview = document.createElement("div");
      preview.className = "availability-timeline";
    }
    preview.replaceChildren();
    container.appendChild(preview);
    const slots = Array.from(container.querySelectorAll(".time-slot"), row => ({
      start: row.querySelector(".slot-start").value,
      end: row.querySelector(".slot-end").value
    })).sort((a,b) => a.start.localeCompare(b.start));
    if (!slots.length) { preview.textContent = "Unavailable"; return; }
    if (slots.some((s,i) => !s.start || !s.end || s.end <= s.start || (i && s.start < slots[i-1].end))) {
      preview.textContent = "Complete valid, non-overlapping time slots to see your timeline.";
      return;
    }
    const bar = document.createElement("div");
    bar.style.cssText = "display:flex;min-height:38px;border-radius:6px;overflow:hidden";
    const legend = document.createElement("div");
    legend.style.cssText = "font-size:13px;line-height:1.6;margin-top:8px";
    let available = 0, breaks = 0;
    function segment(start,end,isBreak) {
      const minutes = Connect623Time.duration(start,end);
      if (minutes <= 0) return;
      const name = isBreak ? "Break" : "Subbing Availability";
      const label = Connect623Time.formatTime(start) + " – " + Connect623Time.formatTime(end) + ": " + name;
      const part = document.createElement("div");
      part.style.cssText = "flex:" + minutes + " 1 0;min-width:0;background:" + (isBreak ? "#646b75" : "#237647") + ";color:white;display:grid;place-items:center;overflow:hidden;font-size:11px";
      part.title = label;
      part.textContent = name;
      bar.appendChild(part);
      const line = document.createElement("div"); line.textContent = label; legend.appendChild(line);
      if (isBreak) breaks += minutes; else available += minutes;
    }
    slots.forEach((s,i) => {
      if (i) segment(slots[i-1].end,s.start,true);
      segment(s.start,s.end,false);
    });
    const total = document.createElement("p");
    const hours = m => Math.floor(m/60) + " hr " + m%60 + " min";
    total.textContent = "Subbing Availability: " + hours(available) + " | Break: " + hours(breaks);
    preview.append(bar,legend,total);
  }

  const calendar =
    document.getElementById("weeklyAvailability");

  days.forEach(function (day, index) {

    const section = document.createElement("div");

    section.className = "availability-day";

    const heading = document.createElement("h3");
    heading.textContent = day;

    const slots = document.createElement("div");
    slots.id = "availabilityDay" + index;

    const button = document.createElement("button");

    button.type = "button";
    button.className = "secondary";
    button.textContent = "+ Add Available Time";

    button.addEventListener("click", function () {
      addSlot(slots, "09:00", "17:00");
    });

    section.appendChild(heading);
    section.appendChild(slots);
    section.appendChild(button);

    calendar.appendChild(section);
    renderTimeline(slots);
  });

  function collectAvailability() {

    const schedule = [];

    days.forEach(function (day, index) {

      const container =
        document.getElementById(
          "availabilityDay" + index
        );

      const slots = Array.from(
        container.querySelectorAll(".time-slot")
      ).map(function (slot) {

        return {
          start: slot.querySelector(
            ".slot-start"
          ).value,

          end: slot.querySelector(
            ".slot-end"
          ).value
        };
      });

      slots.sort(function (a, b) {
        return a.start.localeCompare(b.start);
      });

      slots.forEach(function (slot, i) {

        if (!slot.start || !slot.end ||
            slot.end <= slot.start) {

          throw new Error(
            day + ": End time must be after start time."
          );
        }

        if (i > 0 &&
            slot.start < slots[i - 1].end) {

          throw new Error(
            day + ": Available time slots overlap."
          );
        }
      });

      schedule.push({
        day: day,
        slots: slots
      });
    });

    return schedule;
  }

  function validateLinks(text) {

    const links = text.split(/\r?\n/)
      .map(link => link.trim())
      .filter(Boolean);

    links.forEach(function (link) {

      try {
        const url = new URL(link);

        if (url.protocol !== "https:") {
          throw new Error();
        }

      } catch (error) {

        throw new Error(
          "Please use valid HTTPS portfolio links."
        );
      }
    });

    return links;
  }

  function collectProfile() {

    const profile = {};

    fields.forEach(function (id) {

      const input = document.getElementById(id);

      if (input) {
        profile[id] = input.value.trim();
      }
    });

    if(savedProfile?.email&&String(savedProfile.email).trim().toLowerCase()!==String(profile.email||"").trim().toLowerCase()){
      throw new Error("This browser has a different saved demo teacher. Use a separate browser profile or explicitly clear the existing demo profile first.");
    }
    validateLinks(profile.headshot || "");
    validateLinks(profile.portfolioPhotos || "");
    validateLinks(profile.portfolioVideos || "");
    validateLinks(profile.resumeLink || "");

    profile.weeklyAvailability = savedProfile?.weeklyAvailability || days.map(day => ({day, slots: []}));

    profile.updatedAt =
      new Date().toISOString();

    return profile;
  }

  function restoreProfile(profile) {

    fields.forEach(function (id) {

      const input = document.getElementById(id);

      if (input &&
          typeof profile[id] === "string") {

        input.value = profile[id];
      }
    });

    days.forEach(function (day, index) {

      const container =
        document.getElementById(
          "availabilityDay" + index
        );

      container.replaceChildren();

      const entry =
        (profile.weeklyAvailability || [])
        .find(item => item.day === day);

      if (entry && Array.isArray(entry.slots)) {

        entry.slots.forEach(function (slot) {
          addSlot(container, slot.start, slot.end);
          const row = Array.from(container.querySelectorAll(".time-slot")).at(-1);
          row.querySelectorAll('input[type="time"]').forEach(input => Connect623Time.lock(input));
        });
      }
      renderTimeline(container);
    });
  }

  function renderProfileSummary(profile) {

    const dashboard =
      document.getElementById("dashboard");

    const previous =
      document.getElementById("extendedProfile");

    if (previous) previous.remove();

    const summary = document.createElement("div");

    summary.id = "extendedProfile";
    summary.className = "profile-panel";

    function text(tag, content) {

      const element = document.createElement(tag);

      element.textContent = content;

      summary.appendChild(element);
    }

    text("h3", "My Professional Profile");

    text("p", profile.biography ||
      "No biography added yet.");

    text("h3", "My Portfolio");

    text("p", "Headshot: " +
      (profile.headshot ? "Link added" : "Not added"));

    text("p", "Photos: " +
      validateLinks(
        profile.portfolioPhotos || ""
      ).length);

    text("p", "Videos: " +
      validateLinks(
        profile.portfolioVideos || ""
      ).length);

    text("p", "Resume: " +
      (profile.resumeLink ? "Link added" : "Not added"));

    text("h3", "Weekly Availability");

    profile.weeklyAvailability.forEach(
      function (entry) {

        const times = entry.slots.map(
          slot => window.Connect623Time.formatTime(slot.start) +
  " - " +
  window.Connect623Time.formatTime(slot.end)
        );

        text("p", entry.day + ": " +
          (times.length ?
            times.join(", ") :
            "Unavailable"));
      }
    );

    text("p",
      "Local demo profile only. Not visible to studios."
    );

    const editButton =
      dashboard.querySelector("button");

    dashboard.insertBefore(summary, editButton);
  }

  function persistProfile(profile) {
    if (!storageReadable) throw new Error("Saved data could not be read. Existing data will not be overwritten.");
    if(localStorage.getItem(storageKey)!==lastStoredProfile)throw new Error("Saved teacher data changed in another tab. Reload before saving.");
    const nextRaw=JSON.stringify(profile);
    localStorage.setItem(storageKey,nextRaw);
    lastStoredProfile=nextRaw;
    savedProfile = profile;
    renderProfileSummary(profile);
    document.getElementById("welcome").textContent = "Welcome, " + profile.teacherName;
    document.getElementById("profileSummary").textContent =
      profile.city + ", " + profile.state + " " + profile.zip + " | " + profile.genres +
      " | " + profile.experience + " years experience | $" + Number(profile.rate).toFixed(2) +
      "/hour | " + profile.radius + " mile travel radius";
  }

  function saveProfileOnly() {
    try {
      for (const id of fields) {
        const input = document.getElementById(id);
        if (input && !input.reportValidity()) return;
      }
      persistProfile(collectProfile());
      document.getElementById("profileSaved").textContent = "Teacher profile saved successfully.";
      if (!Connect623Agreement.has("teacher", savedProfile.teacherName, savedProfile.email)) show("dashboard");
    } catch (error) { alert(error.message || "Unable to save profile."); }
  }

  document.getElementById("saveTeacherProfile").onclick = saveProfileOnly;
  document.getElementById("saveSubbingAvailability").onclick = () => {
    try {
      if (!savedProfile) throw new Error("Please save your teacher profile first.");
      const weeklyAvailability = collectAvailability();
      persistProfile({...savedProfile, weeklyAvailability, updatedAt: new Date().toISOString()});
      calendar.querySelectorAll('input[type="time"]').forEach(input => Connect623Time.lock(input));
      document.getElementById("availabilitySaved").textContent = "Your subbing availabilities have been saved successfully.";
    } catch (error) { alert(error.message || "Unable to save availability."); }
  };
  form.addEventListener("submit", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    saveProfileOnly();
  }, true);
  const back = document.createElement("button");
  back.type = "button";
  back.className = "secondary";
  back.textContent = "Back to Dashboard";
  back.onclick = () => {
    if (!savedProfile) { alert("Please save your teacher profile first."); return; }
    show("dashboard");
  };
  panel.appendChild(back);

  try {
    const raw = localStorage.getItem(storageKey);
    lastStoredProfile=raw;
    if (raw) {
      const profile = JSON.parse(raw);
      if (!profile || !profile.teacherName || !Array.isArray(profile.weeklyAvailability)) throw new Error("Invalid saved profile");
      restoreProfile(profile);
      savedProfile = profile;
      renderProfileSummary(profile);
      document.getElementById("welcome").textContent = "Welcome, " + profile.teacherName;
      document.getElementById("profileSummary").textContent = profile.city + ", " + profile.state + " " + profile.zip + " | " + profile.genres + " | " + profile.experience + " years experience | $" + Number(profile.rate).toFixed(2) + "/hour | " + profile.radius + " mile travel radius";
      show("dashboard");
    }
  } catch (error) {
    storageReadable = false;
    console.warn("CONNECT 623 profile restore unavailable.", error);
  }

  // Browser-local consistency check only; not authentication.
  window.connect623DemoProfileIsCurrent=()=>{
    try{return storageReadable&&!!savedProfile&&localStorage.getItem(storageKey)===lastStoredProfile;}catch(_){return false;}
  };
  // Allow testers to clear locally saved information.

  const clearButton = document.createElement("button");

  clearButton.type = "button";
  clearButton.className = "secondary";
  clearButton.textContent = "Clear Saved Demo Profile";

  clearButton.addEventListener("click", function () {

    if (!confirm(
      "Clear your saved teacher profile from this browser?"
    )) return;

    try {

      if(!window.connect623DemoProfileIsCurrent()){alert("Saved teacher data changed or is unavailable. Reload before clearing.");return;}
      localStorage.removeItem(storageKey);
      window.location.reload();

    } catch (error) {

      alert("Unable to clear local profile storage.");
    }
  });

  document.getElementById("dashboard")
    .appendChild(clearButton);

  // Update the development preview notice.

  document.querySelectorAll(".warning")
    .forEach(function (element) {

      if (element.textContent.includes(
        "Information resets when this page is reloaded."
      )) {

        element.textContent =
          "Use fictional test information only. " +
          "No real accounts, emails or bookings are created. " +
          "Teacher profiles are saved locally in this browser. " +
          "Studio lists and substitute requests still reset on reload.";
      }
    });

  // Update the displayed version.

  document.querySelectorAll("footer p")
    .forEach(function (element) {

      if (element.textContent.includes(
        "Development Preview v0.5.0"
      )) {

        element.textContent =
          "Development Preview v0.6.0 — Teacher Profile Edition";
      }
    });

})();
