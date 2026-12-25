const projects = [
  { id: "football", name: "Fußball", grades: [6, 7], icon: "⚽", color: "#dbe8a5", spots: 18, description: "Gemeinsam trainieren, passen und spielen – für Teamgeist und jede Menge Bewegung." },
  { id: "robotics", name: "Robotik-Werkstatt", grades: [7, 8, 9], icon: "🤖", color: "#d3dff0", spots: 12, description: "Baue und programmiere eigene kleine Roboter und probiere neue Ideen aus." },
  { id: "theater", name: "Theater-AG", grades: [6, 7, 8], icon: "🎭", color: "#efc8b6", spots: 16, description: "Erfinde Figuren, übe Szenen und bringe gemeinsam ein Stück auf die Bühne." },
  { id: "art", name: "Kreativwerkstatt", grades: [6, 7, 8, 9], icon: "🎨", color: "#eedf9d", spots: 20, description: "Malen, basteln und mit verschiedenen Materialien eigene Kunstwerke gestalten." },
  { id: "environment", name: "Grüne Schule", grades: [6, 7], icon: "🌱", color: "#bad4b7", spots: 14, description: "Entdecke Natur und Nachhaltigkeit und mache deinen Schulalltag grüner." },
  { id: "coding", name: "Coding-Club", grades: [8, 9], icon: "⌨", color: "#c9c5df", spots: 10, description: "Lerne spielerisch programmieren und entwickle eigene digitale Projekte." },
  { id: "basketball", name: "Basketball", grades: [7, 8, 9], icon: "🏀", color: "#efbd83", spots: 18, description: "Trainiere Dribbling und Würfe und wachse als Team auf dem Spielfeld zusammen." },
  { id: "music", name: "Musikwerkstatt", grades: [6, 7, 8, 9], icon: "🎵", color: "#c9dfdd", spots: 15, description: "Singe, spiele und probiere Rhythmen aus – Vorkenntnisse sind nicht nötig." },
  { id: "debate", name: "Debattierclub", grades: [8, 9], icon: "🗣", color: "#dec8d8", spots: 12, description: "Tausche Argumente aus, höre andere Perspektiven und vertritt deine Meinung." }
];

const grid = document.querySelector("#projectGrid");
const choiceCount = document.querySelector("#choiceCount");
const choiceSelects = ["choice1", "choice2", "choice3"].map(id => document.querySelector(`#${id}`));
const secondChoice = document.querySelector("#secondChoice");
const teacherGrid = document.querySelector("#teacherGrid");
const projectMedia = new Map();
let activePreviewUrls = [];
const sampleWishCounts = {
  football: 24, robotics: 17, theater: 21, art: 15,
  environment: 12, coding: 19, basketball: 22, music: 11, debate: 14
};
let activeGrade = "all";
let activePeriod = "first";

function gradeLabel(grades) {
  if (grades.length === 1) return `Klasse ${grades[0]}`;
  const first = grades[0];
  const last = grades[grades.length - 1];
  return `Klasse ${first}–${last}`;
}

function visibleProjects() {
  return activeGrade === "all"
    ? projects
    : projects.filter(project => project.grades.includes(Number(activeGrade)));
}

function renderProjects() {
  activePreviewUrls.forEach(url => URL.revokeObjectURL(url));
  activePreviewUrls = [];
  const selectedIds = choiceSelects.map(select => select.value).filter(Boolean);
  grid.innerHTML = visibleProjects().map(project => {
    const selected = selectedIds.includes(project.id);
    return `
      <article class="project-card ${selected ? "selected" : ""}" data-project="${project.id}">
        <button class="select-project" type="button" aria-label="${selected ? "Entfernen" : "Hinzufügen"}: ${project.name}" data-select="${project.id}">
          ${selected ? "✓" : "+"}
        </button>
        <div class="project-visual" style="--card-color:${project.color}; background:${project.color}">
          <span class="project-placeholder">${project.icon}</span>
          <div class="project-media" data-media-preview="${project.id}"></div>
        </div>
        <div class="project-body">
          <h3>${project.name}</h3>
          <p class="project-description">${project.description}</p>
          <div class="project-meta">
            <span>${project.spots} freie Plätze</span>
            <span class="grade-badge">${gradeLabel(project.grades)}</span>
          </div>
          <label class="media-upload">
            <input type="file" accept="image/*,video/*" multiple data-media-project="${project.id}" aria-label="Foto oder Video für ${project.name} auswählen" />
            <span>＋ Foto/Video hinzufügen</span>
          </label>
        </div>
      </article>`;
  }).join("");

  visibleProjects().forEach(project => {
    const files = projectMedia.get(project.id) || [];
    if (!files.length) return;
    const slot = grid.querySelector(`[data-media-preview="${project.id}"]`);
    const placeholder = slot.parentElement.querySelector(".project-placeholder");
    placeholder.hidden = true;
    const file = files[0];
    const preview = document.createElement(file.type.startsWith("video/") ? "video" : "img");
    preview.src = URL.createObjectURL(file);
    activePreviewUrls.push(preview.src);
    if (preview instanceof HTMLVideoElement) {
      preview.controls = true;
      preview.muted = true;
    } else {
      preview.alt = `Vorschau: ${project.name}`;
    }
    slot.append(preview);
    if (files.length > 1) {
      const count = document.createElement("span");
      count.className = "project-media-count";
      count.textContent = `${files.length} Dateien`;
      slot.append(count);
    }
  });
}

function renderTeacherSummary() {
  teacherGrid.innerHTML = projects.map(project => `
    <div class="teacher-stat">
      <span>${project.name}</span>
      <strong>${sampleWishCounts[project.id]}</strong>
    </div>
  `).join("");
}

function populateSelect(select, includePrompt = true) {
  const selected = select.value;
  select.innerHTML = `${includePrompt ? `<option value="">Projekt auswählen</option>` : ""}` +
    visibleProjects().map(project =>
      `<option value="${project.id}">${project.name} — ${gradeLabel(project.grades)}</option>`
    ).join("");
  if ([...select.options].some(option => option.value === selected)) {
    select.value = selected;
  }
}

function populateAllChoices() {
  choiceSelects.forEach(select => populateSelect(select));
  const secondSelected = secondChoice.value;
  secondChoice.innerHTML = `<option value="">Projekt für Februar–Juni auswählen</option>` +
    projects.map(project =>
      `<option value="${project.id}">${project.name} — ${gradeLabel(project.grades)}</option>`
    ).join("");
  if ([...secondChoice.options].some(option => option.value === secondSelected)) {
    secondChoice.value = secondSelected;
  }
}

function updateChoiceCount() {
  const values = choiceSelects.map(select => select.value).filter(Boolean);
  choiceCount.textContent = `${values.length} / 3`;
  renderProjects();
}

grid.addEventListener("click", event => {
  const button = event.target.closest("[data-select]");
  if (!button) return;
  const projectId = button.dataset.select;
  const existingIndex = choiceSelects.findIndex(select => select.value === projectId);
  if (existingIndex >= 0) {
    choiceSelects[existingIndex].value = "";
  } else {
    const emptySelect = choiceSelects.find(select => !select.value);
    if (emptySelect) {
      emptySelect.value = projectId;
    } else {
      choiceSelects[2].value = projectId;
    }
  }
  updateChoiceCount();
});

grid.addEventListener("change", event => {
  const input = event.target.closest("[data-media-project]");
  if (!input || !input.files.length) return;
  projectMedia.set(input.dataset.mediaProject, Array.from(input.files));
  renderProjects();
});

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter-button").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeGrade = button.dataset.grade;
    populateAllChoices();
    renderProjects();
    renderTeacherSummary();
  });
});

document.querySelectorAll(".period-card").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".period-card").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activePeriod = button.dataset.period;
    if (activePeriod === "second") {
      document.querySelector("#secondTermToggle").checked = true;
      document.querySelector("#secondChoice").disabled = false;
      document.querySelector("#secondTerm").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
});

choiceSelects.forEach(select => select.addEventListener("change", () => {
  const values = choiceSelects.map(item => item.value).filter(Boolean);
  const hasDuplicates = new Set(values).size !== values.length;
  if (hasDuplicates) {
    const duplicate = values.find((value, index) => values.indexOf(value) !== index);
    const other = choiceSelects.find(item => item.value === duplicate && item !== select);
    if (other) other.value = "";
  }
  updateChoiceCount();
}));

document.querySelector("#passwordToggle").addEventListener("click", event => {
  const password = document.querySelector("#password");
  const show = password.type === "password";
  password.type = show ? "text" : "password";
  event.currentTarget.textContent = show ? "Verbergen" : "Anzeigen";
  event.currentTarget.setAttribute("aria-label", show ? "Passwort verbergen" : "Passwort anzeigen");
});

document.querySelector("#secondTermToggle").addEventListener("change", event => {
  secondChoice.disabled = !event.currentTarget.checked;
  if (event.currentTarget.checked) secondChoice.focus();
});

document.querySelector("#registrationForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;

  const values = choiceSelects.map(select => select.value).filter(Boolean);
  if (values.length !== 3 || new Set(values).size !== 3) {
    choiceCount.textContent = "3 wählen";
    choiceCount.style.color = "#b05a46";
    setTimeout(() => {
      choiceCount.style.color = "";
      updateChoiceCount();
    }, 1800);
    return;
  }

  const toast = document.querySelector("#toast");
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4000);
});

populateAllChoices();
renderProjects();
