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
const studentGrade = document.querySelector("#studentGrade");
const teacherGrid = document.querySelector("#teacherGrid");
const teacherRoster = document.querySelector("#teacherRoster");
const preferenceFields = document.querySelector("#preferenceFields");
const authStatus = document.querySelector("#authStatus");
const microsoftLogin = document.querySelector("#microsoftLogin");
const signOutButton = document.querySelector("#signOut");
const studentNameField = document.querySelector("#studentNameField");
const studentName = document.querySelector("#studentName");
const projectMedia = new Map();
let activePreviewUrls = [];
let supabaseClient = null;
let currentSession = null;
const demoStudents = [
  { name: "Demo-Schüler*in 01", grade: 6, choices: ["football", "theater", "art"] },
  { name: "Demo-Schüler*in 02", grade: 7, choices: ["football", "robotics", "music"] },
  { name: "Demo-Schüler*in 03", grade: 8, choices: ["coding", "basketball", "theater"] },
  { name: "Demo-Schüler*in 04", grade: 9, choices: ["robotics", "debate", "coding"] }
];
let activeGrade = "all";
let activePeriod = "first";

function gradeLabel(grades) {
  if (grades.length === 1) return `Klasse ${grades[0]}`;
  const first = grades[0];
  const last = grades[grades.length - 1];
  return `Klasse ${first}–${last}`;
}

function eligibleProjects() {
  const grade = Number(studentGrade.value);
  return grade ? projects.filter(project => project.grades.includes(grade)) : projects;
}

function visibleProjects() {
  const available = studentGrade.value
    ? eligibleProjects()
    : projects;
  return activeGrade === "all"
    ? available
    : available.filter(project => project.grades.includes(Number(activeGrade)));
}

function renderProjects() {
  activePreviewUrls.forEach(url => URL.revokeObjectURL(url));
  activePreviewUrls = [];
  const selectedIds = choiceSelects.map(select => select.value).filter(Boolean);
  grid.innerHTML = visibleProjects().map(project => {
    const selected = selectedIds.includes(project.id);
    return `
      <article class="project-card ${selected ? "selected" : ""}" data-project="${project.id}">
        <button class="select-project" type="button" aria-label="${selected ? "Entfernen" : "Hinzufügen"}: ${project.name}" data-select="${project.id}" ${!supabaseClient || !studentGrade.value ? "disabled" : ""}>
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
  const wishCounts = Object.fromEntries(projects.map(project => [project.id, 0]));
  demoStudents.forEach(student => student.choices.forEach(projectId => {
    wishCounts[projectId] += 1;
  }));

  teacherGrid.innerHTML = projects.map(project => `
    <div class="teacher-stat">
      <span>${project.name}</span>
      <strong>${wishCounts[project.id]}</strong>
    </div>
  `).join("");

  teacherRoster.innerHTML = demoStudents.map(student => `
    <tr>
      <td>${student.name}</td>
      <td>${student.grade}</td>
      ${student.choices.map(projectId => `<td>${projects.find(project => project.id === projectId).name}</td>`).join("")}
    </tr>
  `).join("");
}

function populateSelect(select, includePrompt = true) {
  const selected = select.value;
  select.innerHTML = `${includePrompt ? `<option value="">Projekt auswählen</option>` : ""}` +
    eligibleProjects().map(project =>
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
    eligibleProjects().map(project =>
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

studentGrade.addEventListener("change", () => {
  populateAllChoices();
  choiceSelects.forEach(select => {
    if (![...select.options].some(option => option.value === select.value)) {
      select.value = "";
    }
  });
  if (![...secondChoice.options].some(option => option.value === secondChoice.value)) {
    secondChoice.value = "";
  }
  updateChoiceCount();
});

document.querySelector("#secondTermToggle").addEventListener("change", event => {
  secondChoice.disabled = !event.currentTarget.checked;
  if (event.currentTarget.checked) secondChoice.focus();
});

document.querySelector("#registrationForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;
  if (!supabaseClient) {
    authStatus.textContent = "Die Datenbankverbindung ist nicht verfügbar. Bitte später erneut versuchen.";
    return;
  }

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
  const grade = Number(studentGrade.value);
  if (!currentSession && !studentName.value.trim()) {
    authStatus.textContent = "Bitte trage im Testmodus deinen Namen ein.";
    studentName.focus();
    return;
  }
  if (!grade || choiceSelects.some(select => !projects.find(project => project.id === select.value)?.grades.includes(grade))) {
    authStatus.textContent = "Bitte wähle Projekte, die für deine Klassenstufe freigegeben sind.";
    return;
  }
  void savePreferences(values);
});

function setAuthState(session) {
  currentSession = session;
  preferenceFields.disabled = !supabaseClient;
  microsoftLogin.hidden = Boolean(session);
  signOutButton.hidden = !session;
  studentNameField.hidden = Boolean(session);
  studentName.required = !session;
  if (session) {
    authStatus.textContent = `Angemeldet als ${session.user.email || "Schulkonto"}. Deine Wünsche bleiben privat.`;
    void loadPreferences();
  } else {
    choiceSelects.forEach(select => { select.value = ""; });
    studentGrade.value = "";
    document.querySelector("#note").value = "";
    document.querySelector("#secondTermToggle").checked = false;
    secondChoice.value = "";
    secondChoice.disabled = true;
    populateAllChoices();
    updateChoiceCount();
    authStatus.textContent = supabaseClient
      ? "Microsoft-Anmeldung ist optional. Testmodus: Einträge ohne Konto können später nicht selbst bearbeitet werden."
      : "Datenbank nicht verbunden. Eine Anmeldung oder Übermittlung ist derzeit nicht möglich.";
  }
  renderProjects();
}

async function loadPreferences() {
  const userId = currentSession.user.id;
  const { data, error } = await supabaseClient
    .from("projekt_wuensche")
    .select("klassenstufe, projekt_1_halbjahr_1, projekt_1_halbjahr_2, projekt_1_halbjahr_3, begruendung, projekt_2_halbjahr")
    .eq("user_id", userId)
    .maybeSingle();

  if (currentSession?.user.id !== userId) return;
  if (error) {
    authStatus.textContent = `Deine gespeicherten Wünsche konnten nicht geladen werden: ${error.message}`;
    return;
  }
  if (!data) return;

  studentGrade.value = String(data.klassenstufe);
  populateAllChoices();
  choiceSelects[0].value = data.projekt_1_halbjahr_1;
  choiceSelects[1].value = data.projekt_1_halbjahr_2;
  choiceSelects[2].value = data.projekt_1_halbjahr_3;
  document.querySelector("#note").value = data.begruendung || "";
  secondChoice.value = data.projekt_2_halbjahr || "";
  const hasSecondChoice = Boolean(data.projekt_2_halbjahr);
  document.querySelector("#secondTermToggle").checked = hasSecondChoice;
  secondChoice.disabled = !hasSecondChoice;
  updateChoiceCount();
}

async function savePreferences(values) {
  authStatus.textContent = "Deine Projektwünsche werden gespeichert …";
  const user = currentSession?.user;
  const payload = {
    schueler_name: user
      ? user.user_metadata?.full_name || user.user_metadata?.name || user.email
      : studentName.value.trim(),
    klassenstufe: Number(studentGrade.value),
    projekt_1_halbjahr_1: values[0],
    projekt_1_halbjahr_2: values[1],
    projekt_1_halbjahr_3: values[2],
    begruendung: document.querySelector("#note").value.trim() || null,
    projekt_2_halbjahr: document.querySelector("#secondTermToggle").checked ? secondChoice.value || null : null,
    updated_at: new Date().toISOString()
  };
  if (user) payload.user_id = user.id;

  const query = supabaseClient.from("projekt_wuensche");
  const { error } = user
    ? await query.upsert(payload, { onConflict: "user_id" })
    : await query.insert(payload);

  if (error) {
    authStatus.textContent = `Speichern fehlgeschlagen: ${error.message}`;
    return;
  }

  authStatus.textContent = user
    ? "Deine Projektwünsche wurden gespeichert. Andere Schüler*innen können sie nicht sehen."
    : "Deine Test-Anmeldung wurde gesendet. Du kannst sie ohne Konto später nicht selbst ändern.";
  const toast = document.querySelector("#toast");
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4000);
}

microsoftLogin.addEventListener("click", async () => {
  if (!supabaseClient) {
    authStatus.textContent = "Die Supabase-Verbindung ist noch nicht eingerichtet. Bitte die Schul-IT-Konfiguration abwarten.";
    return;
  }
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: "azure",
    options: {
      scopes: "email openid profile",
      redirectTo: `${window.location.origin}${window.location.pathname}`
    }
  });
  if (error) authStatus.textContent = `Microsoft-Anmeldung fehlgeschlagen: ${error.message}`;
});

signOutButton.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    authStatus.textContent = `Abmelden fehlgeschlagen: ${error.message}`;
    return;
  }
  setAuthState(null);
  authStatus.textContent = "Du wurdest abgemeldet.";
});

document.querySelectorAll("[data-role]").forEach(button => {
  button.addEventListener("click", () => {
    const isStudent = button.dataset.role === "student";
    const destination = isStudent ? "#projects" : "#lehrerbereich";
    const message = isStudent
      ? "Schüler*innen-Bereich geöffnet. Melde dich mit deinem Schul-Microsoft-Konto an, um Wünsche zu speichern."
      : "Lehrkräfte-Demo geöffnet. Die angezeigten Schüler*innen und Wünsche sind frei erfunden.";
    document.querySelector("#roleFeedback").textContent = message;
    document.querySelector(destination).scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

populateAllChoices();
renderProjects();
renderTeacherSummary();

const supabaseConfig = window.GTS_SUPABASE_CONFIG;
const isGenericSupabaseHost = (() => {
  try {
    return new URL(supabaseConfig?.url).hostname === "supabase.co";
  } catch {
    return true;
  }
})();

if (!window.supabase || !supabaseConfig?.url || !supabaseConfig?.publishableKey || isGenericSupabaseHost) {
  microsoftLogin.disabled = true;
  preferenceFields.disabled = true;
  authStatus.textContent = isGenericSupabaseHost
    ? "Die angegebene URL ist die allgemeine Supabase-Adresse. Bitte trage unter Project Settings → API die Project URL deines Projekts ein, bevor du dich anmelden kannst."
    : "Microsoft-Anmeldung noch nicht verbunden. Die Schul-IT muss zuerst Supabase konfigurieren; es werden keine Daten gespeichert.";
} else {
  supabaseClient = window.supabase.createClient(supabaseConfig.url, supabaseConfig.publishableKey);
  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      authStatus.textContent = `Anmeldestatus konnte nicht geladen werden: ${error.message}`;
      setAuthState(null);
      return;
    }
    setAuthState(data.session);
  });
  supabaseClient.auth.onAuthStateChange((_event, session) => setAuthState(session));
}
