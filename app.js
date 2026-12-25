const projects = [
  { id: "football", name: "Football", grades: [6, 7], icon: "⚽", color: "#dbe8a5", spots: 18 },
  { id: "robotics", name: "Robotics Lab", grades: [7, 8, 9], icon: "🤖", color: "#d3dff0", spots: 12 },
  { id: "theater", name: "Theater Club", grades: [6, 7, 8], icon: "🎭", color: "#efc8b6", spots: 16 },
  { id: "art", name: "Creative Arts", grades: [6, 7, 8, 9], icon: "🎨", color: "#eedf9d", spots: 20 },
  { id: "environment", name: "Green School", grades: [6, 7], icon: "🌱", color: "#bad4b7", spots: 14 },
  { id: "coding", name: "Coding Studio", grades: [8, 9], icon: "⌨", color: "#c9c5df", spots: 10 },
  { id: "basketball", name: "Basketball", grades: [7, 8, 9], icon: "🏀", color: "#efbd83", spots: 18 },
  { id: "music", name: "Music Makers", grades: [6, 7, 8, 9], icon: "🎵", color: "#c9dfdd", spots: 15 },
  { id: "debate", name: "Debate Society", grades: [8, 9], icon: "🗣", color: "#dec8d8", spots: 12 }
];

const grid = document.querySelector("#projectGrid");
const choiceCount = document.querySelector("#choiceCount");
const choiceSelects = ["choice1", "choice2", "choice3"].map(id => document.querySelector(`#${id}`));
const secondChoice = document.querySelector("#secondChoice");
let activeGrade = "all";
let activePeriod = "first";

function gradeLabel(grades) {
  if (grades.length === 1) return `Grade ${grades[0]}`;
  const first = grades[0];
  const last = grades[grades.length - 1];
  return `${first}–${last} grade`;
}

function visibleProjects() {
  return activeGrade === "all"
    ? projects
    : projects.filter(project => project.grades.includes(Number(activeGrade)));
}

function renderProjects() {
  const selectedIds = choiceSelects.map(select => select.value).filter(Boolean);
  grid.innerHTML = visibleProjects().map(project => {
    const selected = selectedIds.includes(project.id);
    return `
      <article class="project-card ${selected ? "selected" : ""}" data-project="${project.id}">
        <button class="select-project" type="button" aria-label="${selected ? "Remove" : "Add"} ${project.name}" data-select="${project.id}">
          ${selected ? "✓" : "+"}
        </button>
        <div class="project-visual" style="--card-color:${project.color}; background:${project.color}">
          <span>${project.icon}</span>
        </div>
        <div class="project-body">
          <h3>${project.name}</h3>
          <div class="project-meta">
            <span>${project.spots} places</span>
            <span class="grade-badge">${gradeLabel(project.grades)}</span>
          </div>
        </div>
      </article>`;
  }).join("");
}

function populateSelect(select, includePrompt = true) {
  const selected = select.value;
  select.innerHTML = `${includePrompt ? `<option value="">Select a project</option>` : ""}` +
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
  secondChoice.innerHTML = `<option value="">Select a project for February–June</option>` +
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

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter-button").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeGrade = button.dataset.grade;
    populateAllChoices();
    renderProjects();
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
  event.currentTarget.textContent = show ? "Hide" : "Show";
  event.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password");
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
    choiceCount.textContent = "Choose 3";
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
