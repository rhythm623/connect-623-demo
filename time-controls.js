
(function () {
  "use strict";

  // CONNECT 623 v0.8.2
  // Shared Date and AM/PM Time Controls

  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

  function to24Hour(hour, minute, period) {
    const h = Number(hour);
    const m = Number(minute);

    if (!hour || minute === "" ||
        !Number.isInteger(h) || h < 1 || h > 12 ||
        !Number.isInteger(m) || m < 0 || m > 59 ||
        !["AM", "PM"].includes(period)) {
      return "";
    }

    const converted = (h % 12) +
      (period === "PM" ? 12 : 0);

    return String(converted).padStart(2, "0") +
      ":" + String(m).padStart(2, "0");
  }

  function formatTime(value) {
    if (!validTime.test(value)) return "";

    const [hour, minute] = value.split(":").map(Number);

    return (hour % 12 || 12) + ":" +
      String(minute).padStart(2, "0") +
      (hour >= 12 ? " PM" : " AM");
  }

  function duration(start, end) {
    if (!validTime.test(start) ||
        !validTime.test(end)) return null;

    const minutes = value => {
      const [h, m] = value.split(":").map(Number);
      return h * 60 + m;
    };

    return minutes(end) - minutes(start);
  }

  const style = document.createElement("style");

  style.textContent = `
    .connect-confirm-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin: 4px 0 12px;
    }

    .connect-confirm-actions button {
      margin: 0;
      padding: 10px;
      font-size: 14px;
    }

    .connect-confirm-button {
      background: #237647;
    }

    .connect-edit-button {
      background: #29435e;
    }

    .connect-confirm-actions button:disabled {
      opacity: 0.45;
      cursor: default;
    }

    .connect-confirm-status {
      font-size: 13px;
      color: #a6efba;
      margin: 4px 0 10px;
    }

    .connect-time-controls select:disabled,
    input[data-connect-date-enhanced]:read-only {
      opacity: 0.85;
      border-color: #438c65;
      color: white;
    }

    .connect-date-hint {
      font-size: 13px;
      color: #ffd580;
      margin: 4px 0;
    }
  `;

  document.head.appendChild(style);

  const locks = new WeakMap();

  function createLock(input, anchor, controls, validate) {
    const actions = document.createElement("div");
    actions.className = "connect-confirm-actions";

    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "connect-confirm-button";
    confirmButton.textContent = "Confirm";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "connect-edit-button";
    editButton.textContent = "Edit";

    const status = document.createElement("div");
    status.className = "connect-confirm-status";
    status.setAttribute("aria-live", "polite");

    actions.append(confirmButton, editButton);
    anchor.after(actions);
    actions.after(status);

    let locked = false;

    function setLocked(next) {
      locked = next;

      controls.forEach(control => {
        if (control.type === "date") {
          control.readOnly = next;
        } else {
          control.disabled = next;
        }
      });

      confirmButton.disabled = next;
      editButton.disabled = !next;

      status.textContent = next
        ? "Confirmed — protected from accidental changes."
        : "";
    }

    confirmButton.onclick = () => {
      if (!validate()) return;
      setLocked(true);
    };

    editButton.onclick = () => {
      setLocked(false);
      controls[0].focus();
    };

    locks.set(input, {
      unlock: () => setLocked(false),
      lock: () => {
        if (validate()) setLocked(true);
      },
      isLocked: () => locked
    });

    input.addEventListener("connect-time-refresh", () => {
      setLocked(false);
    });

    input.addEventListener("connect-date-refresh", () => {
      setLocked(false);
    });

    if (input.form) {
      input.form.addEventListener("reset", () => {
        setLocked(false);
      });
    }

    setLocked(false);
  }

  function createSelect(label, options) {
    const select = document.createElement("select");

    select.setAttribute("aria-label", label);
    select.style.width = "100%";
    select.style.minWidth = "0";

    options.forEach(value => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value || "Select";
      select.appendChild(option);
    });

    return select;
  }

  function enhance(input) {
    if (!input || input.type !== "time" ||
        input.dataset.connectTimeEnhanced) return;

    const wrapper = document.createElement("div");
    wrapper.className = "connect-time-controls";
    wrapper.style.display = "grid";
    wrapper.style.gridTemplateColumns =
      "repeat(3, minmax(0, 1fr))";
    wrapper.style.gap = "6px";

    const label = input.labels && input.labels.length
      ? input.labels[0].textContent.trim()
      : "Time";

    const hour = createSelect(label + " Hour", [
      "",
      ...Array.from({ length: 12 }, (_, i) =>
        String(i + 1))
    ]);

    const minute = createSelect(label + " Minute", [
      "",
      ...Array.from({ length: 60 }, (_, i) =>
        String(i).padStart(2, "0"))
    ]);

    const period = createSelect(
      label + " AM or PM", ["", "AM", "PM"]
    );

    const controls = [hour, minute, period];
    const required = input.required;

    controls.forEach(select => {
      select.required = required;
      wrapper.appendChild(select);
    });

    function syncFromInput() {
      if (!input.value) {
        controls.forEach(select => {
          select.value = "";
        });
        return;
      }

      const [h, m] = input.value.split(":").map(Number);

      hour.value = String(h % 12 || 12);
      minute.value = String(m).padStart(2, "0");
      period.value = h >= 12 ? "PM" : "AM";
    }

    function syncToInput() {
      input.value =
        hour.value && minute.value && period.value
          ? to24Hour(hour.value, minute.value, period.value)
          : "";

      input.dispatchEvent(
        new Event("input", { bubbles: true })
      );

      input.dispatchEvent(
        new Event("change", { bubbles: true })
      );
    }

    syncFromInput();

    input.dataset.connectTimeEnhanced = "true";
    input.required = false;
    input.hidden = true;

    input.after(wrapper);

    controls.forEach(select => {
      select.addEventListener("change", syncToInput);
    });

    input.addEventListener(
      "connect-time-refresh", syncFromInput
    );

    if (input.form) {
      input.form.addEventListener("reset", () => {
        setTimeout(syncFromInput, 0);
      });
    }

    createLock(input, wrapper, controls, () => {
      if (!validTime.test(input.value)) {
        alert("Please select the hour, minute and AM or PM.");
        controls.find(control => !control.value)?.focus();
        return false;
      }

      return true;
    });
  }

  function enhanceDate(input) {
    if (!input || input.type !== "date" ||
        input.dataset.connectDateEnhanced) return;

    input.dataset.connectDateEnhanced = "true";

    const hint = document.createElement("p");
    hint.className = "connect-date-hint";

    function updateHint() {
      hint.textContent = input.value
        ? "Selected date: " + input.value
        : "No date selected. Please choose a date.";
    }

    input.after(hint);

    input.addEventListener("input", updateHint);
    input.addEventListener("change", updateHint);
    input.addEventListener(
      "connect-date-refresh", updateHint
    );

    if (input.form) {
      input.form.addEventListener("reset", () => {
        setTimeout(updateHint, 0);
      });
    }

    createLock(input, hint, [input], () => {
      if (!input.value) {
        alert("Please select a date.");
        input.focus();
        return false;
      }

      if (!input.checkValidity()) {
        input.reportValidity();
        return false;
      }

      return true;
    });

    updateHint();
  }

  function enhanceAll(root = document) {
    root.querySelectorAll('input[type="time"]')
      .forEach(enhance);

    root.querySelectorAll('input[type="date"]')
      .forEach(enhanceDate);
  }

  function unlock(input) {
    locks.get(input)?.unlock();
  }

  function lock(input) {
    locks.get(input)?.lock();
  }

  function isLocked(input) {
    return locks.get(input)?.isLocked() || false;
  }

  window.Connect623Time = {
    to24Hour,
    formatTime,
    duration,
    enhance,
    enhanceDate,
    enhanceAll,
    unlock,
    lock,
    isLocked
  };

})();
