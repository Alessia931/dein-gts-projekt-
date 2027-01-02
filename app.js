const CONFIG = Object.freeze({
  votingDeadline: "2027-09-30T23:59:59+02:00"
});

const projectPalette = ["#e6f3ee", "#f7eee2", "#e9eff8", "#f5e8eb", "#eff1df", "#e9e7f5"];
const knownProjects = new Map((Array.isArray(window.initialProjects) ? window.initialProjects : []).map((project) => [project.id, project]));
const projectIcons = { football: "⚽", robotics: "🤖", theater: "🎭", art: "🎨", environment: "🌱", coding: "⌨", basketball: "🏀", music: "🎵", debate: "🗣" };
const projectMedia = new Map();
let activePreviewUrls = [];
const config = window.GTS_SUPABASE_CONFIG;
const supabaseClient = window.supabase && config
  ? window.supabase.createClient(config.url, config.publishableKey)
  : null;

const state = {
  semester: 1,
  catalogGrade: "all",
  projects: [],
  preferences: [],
  submissions: [],
  teacherProjects: [],
  session: null,
  isTeacher: false,
  showTeacherLogin: false,
  isSigningIn: false,
  loadingProjects: false,
  automaticAssignmentRunning: false,
  electionOpen: false
};
let teacherRequestId = 0;

const elements = {
  roleButtons: document.querySelectorAll("[data-role-choice]"),
  roleFeedback: document.querySelector("#roleFeedback"),
  semesterButtons: document.querySelectorAll("[data-semester]"),
  projectGrid: document.querySelector("#projectGrid"),
  projectEmpty: document.querySelector("#projectEmpty"),
  electionClosed: document.querySelector("#electionClosed"),
  choiceFields: [1, 2, 3].map((number) => document.querySelector(`#projectChoice${number}`)),
  registrationForm: document.querySelector("#registrationForm"),
  studentName: document.querySelector("#studentName"),
  studentGrade: document.querySelector("#studentGrade"),
  studentClass: document.querySelector("#studentClass"),
  registrationMessage: document.querySelector("#registrationMessage"),
  authStatus: document.querySelector("#authStatus"),
  signInButton: document.querySelector("#signInButton"),
  signOutButton: document.querySelector("#signOutButton"),
  teacherSection: document.querySelector("#teacherDashboard"),
  teacherPage: document.querySelector("#lehrerbereich"),
  teacherHeading: document.querySelector("#teacherHeading"),
  teacherActions: document.querySelector("#teacherHeading .teacher-actions"),
  teacherSignOutButton: document.querySelector("#teacherSignOutButton"),
  teacherNotice: document.querySelector("#lehrerbereich .teacher-notice"),
  teacherLoginForm: document.querySelector("#teacherLoginForm"),
  teacherLoginEmail: document.querySelector("#teacherEmail"),
  teacherLoginPassword: document.querySelector("#teacherPassword"),
  teacherLoginSubmit: document.querySelector("#teacherLoginSubmit"),
  teacherLoginMessage: document.querySelector("#teacherLoginMessage"),
  teacherStatus: document.querySelector("#teacherStatus"),
  teacherSemester: document.querySelector("#teacherSemester"),
  teacherProjectForm: document.querySelector("#teacherProjectForm"),
  teacherProjectList: document.querySelector("#teacherProjectList"),
  proposalList: document.querySelector("#proposalList"),
  assignmentTable: document.querySelector("#assignmentTable"),
  assignmentMessage: document.querySelector("#assignmentMessage"),
  automaticAssignmentButton: document.querySelector("#automaticAssignment"),
  automaticAssignmentMessage: document.querySelector("#automaticAssignmentMessage"),
  exportAllButton: document.querySelector("#exportAllCsv"),
  electionOverview: document.querySelector("#electionOverview"),
  classCompleteness: document.querySelector("#classCompleteness"),
  electionOpenToggle: document.querySelector("#electionOpenToggle"),
  electionStatus: document.querySelector("#electionStatus"),
  lateStudentForm: document.querySelector("#lateStudentForm"),
  lateStudentProject: document.querySelector("#lateStudentProject"),
  lateStudentMessage: document.querySelector("#lateStudentMessage"),
  printRostersButton: document.querySelector("#printRostersButton"),
  printRosters: document.querySelector("#printRosters"),
  resetSchoolYearButton: document.querySelector("#resetSchoolYear"),
  resetMessage: document.querySelector("#resetMessage"),
  qrDialog: document.querySelector("#qrDialog"),
  showQrButton: document.querySelector("#showQrButton"),
  submissionConfirmation: document.querySelector("#submissionConfirmation"),
  main: document.querySelector("main"),
  proposalForm: document.querySelector("#projectProposalForm"),
  proposalMessage: document.querySelector("#proposalMessage"),
  currentSchoolYear: document.querySelector("#currentSchoolYear"),
  votingDeadlineLabel: document.querySelector("#votingDeadlineLabel"),
  deadlineCountdown: document.querySelector("#deadlineCountdown")
};

function getVotingDeadline() {
  const deadline = new Date(CONFIG.votingDeadline);
  if (Number.isNaN(deadline.getTime())) {
    throw new Error("CONFIG.votingDeadline ist kein gültiges Datum.");
  }
  return deadline;
}

function isDeadlinePassed(now = new Date()) {
  return now.getTime() > getVotingDeadline().getTime();
}

function isElectionOpen() {
  return !isDeadlinePassed();
}


function renderSchoolYearAndDeadline(now = new Date()) {
  const year = now.getFullYear();
  const schoolYearStart = now.getMonth() >= 7 ? year : year - 1;
  if (elements.currentSchoolYear) {
    elements.currentSchoolYear.textContent = `${schoolYearStart} / ${schoolYearStart + 1}`;
  }

  const deadline = getVotingDeadline();
  if (elements.votingDeadlineLabel) {
    elements.votingDeadlineLabel.textContent = new Intl.DateTimeFormat("de-DE", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(deadline);
  }
  if (elements.deadlineCountdown) {
    if (now.getTime() > deadline.getTime()) {
      elements.deadlineCountdown.textContent = "Der Wahlzeitraum ist beendet.";
    } else {
      const remainingDays = Math.ceil((deadline.getTime() - now.getTime()) / 86400000);
      elements.deadlineCountdown.textContent = remainingDays === 0
        ? "Heute ist der letzte Wahltag."
        : `Noch ${remainingDays} ${remainingDays === 1 ? "Tag" : "Tage"} bis zum Ende der Wahl.`;
    }
  }
}

function refreshDeadlineUi() {
  renderSchoolYearAndDeadline();
  if (elements.electionOpenToggle) {
    elements.electionOpenToggle.checked = isElectionOpen();
    elements.electionOpenToggle.disabled = isDeadlinePassed();
  }
  if (elements.electionStatus && isDeadlinePassed()) {
    elements.electionStatus.textContent = "Die Wahl ist wegen des erreichten Enddatums beendet.";
  }
  renderProjects();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function setMessage(element, message, type = "") {
  if (!element) return;
  element.textContent = message;
  element.className = type ? `form-message ${type}` : "form-message";
}

function cleanText(value, multiline = false) {
  const normalized = String(value ?? "").normalize("NFC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return multiline
    ? normalized.split(/\r?\n/).map((line) => line.trim()).join("\n").trim()
    : normalized.replace(/\s+/g, " ").trim();
}

function projectTitle(id) {
  return state.projects.find((project) => project.id === id)?.name
    || state.teacherProjects.find((project) => project.id === id)?.name
    || id
    || "Noch nicht zugeteilt";
}

function getUser() {
  return state.session?.user || null;
}

let selectedProjectIds = ["", "", ""];

function getSelectedProjectIds() {
  return [...selectedProjectIds];
}

function setSelectedProjectIds(ids = []) {
  selectedProjectIds = [ids[0] || "", ids[1] || "", ids[2] || ""];
  renderProjects();
}

function selectedCount() {
  return getSelectedProjectIds().filter(Boolean).length;
}

function renderProjects() {
  if (!elements.projectGrid) return;
  activePreviewUrls.forEach((url) => URL.revokeObjectURL(url));
  activePreviewUrls = [];
  const grade = Number(elements.studentGrade?.value);
  const eligibleProjects = state.projects.filter((project) =>
    !grade || (project.grades || []).includes(grade)
  );
  const visibleProjects = eligibleProjects.filter((project) =>
    state.catalogGrade === "all" || (project.grades || []).includes(Number(state.catalogGrade))
  );

  elements.projectGrid.innerHTML = visibleProjects.map((project, index) => {
    const selected = getSelectedProjectIds().includes(project.id);
    const description = project.description || knownProjects.get(project.id)?.description || "Weitere Informationen folgen.";
    const grades = (project.grades || []).join(", ");
    return `<article class="project-card${selected ? " selected" : ""}" style="--project-color:${projectPalette[index % projectPalette.length]}">
      <div class="project-visual" style="--card-color:${projectPalette[index % projectPalette.length]}">
        <span class="project-placeholder">${escapeHtml(projectIcons[project.id] || "✦")}</span>
        <div class="project-media" data-media-preview></div>
      </div>
      <div class="project-body">
        <div class="project-card__topline"><span class="project-grade">Klassen ${escapeHtml(grades)}</span>${selected ? '<span class="selected-badge">Ausgewählt</span>' : ""}</div>
        <h3>${escapeHtml(project.name)}</h3>
        ${project.teacher_name ? `<p class="project-teacher" style="font-size: 0.9rem; color: #555; margin: 4px 0 8px;"><strong>Leitung:</strong> ${escapeHtml(project.teacher_name)}</p>` : ""}
        <p class="project-description">${escapeHtml(description)}</p>
        <button type="button" class="secondary-button project-select" data-select-project="${escapeHtml(project.id)}" ${!selected && selectedCount() >= 3 ? "disabled" : ""}>${selected ? "Auswahl entfernen" : "Als Wunsch wählen"}</button>
${state.isTeacher ? `
<label class="media-upload">
  <span>+ Foto/Video hinzufügen</span>
  <input type="file" accept="image/*,video/*" multiple data-media-project="${project.id}">
</label>
<button type="button" class="secondary-button" style="color: #dc2626; border-color: #dc2626; margin-top: 8px;" data-delete-project="${project.id}">Projekt löschen</button>
` : ""}
      </div>
    </article>`;
  }).join("");
  visibleProjects.forEach((project) => {
    const files = projectMedia.get(project.id) || [];
    if (!files.length) return;
    const card = [...elements.projectGrid.querySelectorAll(".project-card")].find((item) =>
      item.querySelector("[data-select-project]")?.dataset.selectProject === project.id
    );
    const slot = card?.querySelector("[data-media-preview]");
    const placeholder = card?.querySelector(".project-placeholder");
    if (!slot || !placeholder) return;
    placeholder.hidden = true;
    files.forEach((file, fileIndex) => {
      const slide = document.createElement("div");
      slide.className = "project-media-item";

      const isVideo = typeof file === "string"
        ? /\.(mp4|webm|ogg|mov)(\?|$)/i.test(file)
        : file.type.startsWith("video/");
      const preview = document.createElement(isVideo ? "video" : "img");
      const srcUrl = typeof file === "string" ? file : URL.createObjectURL(file);
      preview.src = srcUrl;
      if (typeof file !== "string") activePreviewUrls.push(srcUrl);

      if (preview instanceof HTMLVideoElement) {
        preview.controls = true;
        preview.muted = true;
        preview.playsInline = true;
      } else {
        preview.alt = `Vorschau ${fileIndex + 1}: ${project.name}`;
      }
      slide.append(preview);

      if (files.length > 1) {
        const count = document.createElement("span");
        count.className = "project-media-count";
        count.textContent = `${fileIndex + 1} / ${files.length}`;
        slide.append(count);
      }

      if (state.isTeacher && typeof file === "string") {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "project-media-delete";
        delBtn.title = "Bild/Video löschen";
        delBtn.textContent = "×";
        delBtn.dataset.deleteMediaUrl = file;
        delBtn.dataset.deleteMediaProject = String(project.id);
        slide.append(delBtn);
      }

      slot.append(slide);
    });
  });
  if (elements.projectEmpty) {
    elements.projectEmpty.hidden = visibleProjects.length > 0;
    elements.projectEmpty.textContent = state.loadingProjects
      ? "Projekte werden geladen …"
      : grade
        ? "Für diese Klassenstufe gibt es in diesem Halbjahr noch keine freigegebenen Projekte."
        : "Für dieses Halbjahr gibt es noch keine freigegebenen Projekte.";
  }
  elements.choiceFields.forEach((field, index) => {
    if (!field) return;
    const selected = getSelectedProjectIds()[index];
    const otherSelections = new Set(getSelectedProjectIds().filter((id, otherIndex) => id && otherIndex !== index));
    field.innerHTML = `<option value="">${index + 1}. Wunsch auswählen</option>${eligibleProjects.map((project) => {
      const duplicateChoice = otherSelections.has(project.id);
      return `<option value="${escapeHtml(project.id)}" ${project.id === selected ? "selected" : ""} ${duplicateChoice ? "disabled" : ""}>${escapeHtml(project.name)}${duplicateChoice ? " (bereits gewählt)" : ""}</option>`;
    }).join("")}`;
  });
  const counter = document.querySelector("#choiceCounter");
  if (counter) counter.textContent = `${selectedCount()} von 3 Wünschen ausgewählt`;
  if (elements.registrationForm) {
    const preferenceFields = document.querySelector("#preferenceFields");
    if (preferenceFields) preferenceFields.disabled = !supabaseClient || !isElectionOpen();
  }
  if (elements.electionClosed) {
    elements.electionClosed.hidden = isElectionOpen();
    elements.electionClosed.textContent = isDeadlinePassed()
      ? "Die Projektwahl ist bereits beendet."
      : "Die Projektwahl ist derzeit geschlossen.";
  }
}

async function fetchStudentProjects() {
  if (!supabaseClient) {
    state.projects = [];
    renderProjects();
    return;
  }
  state.loadingProjects = true;
  renderProjects();
  const { data, error } = await supabaseClient
    .from("projects")
    .select("id, name, description, grades, halbjahr, max_capacity, status, is_active")
    .eq("halbjahr", state.semester)
    .eq("status", "approved")
    .eq("is_active", true)
    .order("name");
  state.loadingProjects = false;
  if (error) {
    state.projects = [];
    renderProjects();
    setMessage(elements.registrationMessage, `Projekte konnten nicht geladen werden: ${error.message}`, "error");
    return;
  }
  state.projects = data || [];
  renderProjects();
}

async function fetchElectionStatus(semester = state.semester) {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from("gts_settings")
    .select("halbjahr, election_open")
    .eq("halbjahr", semester)
    .maybeSingle();
  if (error) {
    state.electionOpen = false;
    renderProjects();
    setMessage(elements.registrationMessage, `Wahlstatus konnte nicht geladen werden: ${error.message}`, "error");
    return;
  }
  state.electionOpen = data?.election_open === true;
  renderProjects();
}

async function loadStudentPreferences() {
  const user = getUser();
  if (!user || !supabaseClient) {
    setSelectedProjectIds([]);
    return;
  }
  const { data, error } = await supabaseClient
    .from("projekt_wuensche")
    .select("projekt_1_halbjahr_1, projekt_1_halbjahr_2, projekt_1_halbjahr_3, begruendung, klassenstufe")
    .eq("user_id", user.id)
    .eq("halbjahr", state.semester)
    .maybeSingle();
  if (error) {
    setMessage(elements.registrationMessage, `Gespeicherte Wünsche konnten nicht geladen werden: ${error.message}`, "error");
    return;
  }
  if (!data) {
    setSelectedProjectIds([]);
    return;
  }
  if (elements.studentGrade && data.klassenstufe) elements.studentGrade.value = String(data.klassenstufe);
  const reason = document.querySelector("#reason");
  if (reason) reason.value = data.begruendung || "";
  setSelectedProjectIds([
    data.projekt_1_halbjahr_1,
    data.projekt_1_halbjahr_2,
    data.projekt_1_halbjahr_3
  ]);
}

function updateAuthUi() {
  if (elements.studentName) {
    elements.studentName.hidden = false;
    elements.studentName.required = true;
    const nameLabel = document.querySelector("#studentNameField");
    if (nameLabel) nameLabel.hidden = false;
  }
  if (elements.teacherPage) elements.teacherPage.hidden = !state.isTeacher && !state.showTeacherLogin;
  if (elements.teacherSection) elements.teacherSection.hidden = !state.isTeacher;
  if (elements.teacherHeading) elements.teacherHeading.hidden = !state.isTeacher;
  if (elements.teacherActions) elements.teacherActions.hidden = !state.isTeacher;
  if (elements.teacherStatus) elements.teacherStatus.hidden = !state.isTeacher;
  if (elements.teacherNotice) elements.teacherNotice.hidden = !state.isTeacher;
  if (elements.teacherLoginForm) elements.teacherLoginForm.hidden = state.isTeacher;
  if (elements.teacherSignOutButton) elements.teacherSignOutButton.hidden = !state.isTeacher;
}

async function handleAuthSession(session) {
  state.session = session;
  state.isTeacher = Boolean(session?.access_token)
    && session?.user?.app_metadata?.role === "teacher";
  updateAuthUi();
  await Promise.all([fetchStudentProjects(), fetchElectionStatus(state.semester)]);
  await loadStudentPreferences();
  if (state.isTeacher) await loadTeacherDashboard();
}

async function signIn(event) {
  event?.preventDefault();
  if (state.isSigningIn) return;
  if (!elements.teacherLoginForm?.reportValidity()) return;
  if (!supabaseClient) {
    setMessage(elements.teacherLoginMessage, "Die Supabase-Konfiguration fehlt.", "error");
    return;
  }
  const email = cleanText(elements.teacherLoginEmail?.value);
  const password = elements.teacherLoginPassword?.value || "";
  state.isSigningIn = true;
  if (elements.teacherLoginSubmit) elements.teacherLoginSubmit.disabled = true;
  setMessage(elements.teacherLoginMessage, "Anmeldung läuft …");
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      if (elements.teacherLoginPassword) elements.teacherLoginPassword.value = "";
      setMessage(elements.teacherLoginMessage, "E-Mail oder Passwort falsch. Bitte erneut versuchen.", "error");
      return;
    }
    const isAuthorizedTeacher = Boolean(data.session?.access_token)
      && data.user?.app_metadata?.role === "teacher";
    if (!isAuthorizedTeacher) {
      if (elements.teacherLoginPassword) elements.teacherLoginPassword.value = "";
      await supabaseClient.auth.signOut();
      setMessage(elements.teacherLoginMessage, "Dieses Konto hat keine von der Schule freigeschaltete Lehrkraftrolle.", "error");
      return;
    }
    if (elements.teacherLoginPassword) elements.teacherLoginPassword.value = "";
    state.showTeacherLogin = true;
    await handleAuthSession(data.session);
  } catch (error) {
    if (elements.teacherLoginPassword) elements.teacherLoginPassword.value = "";
    setMessage(elements.teacherLoginMessage, "Anmeldung fehlgeschlagen. Bitte prüfe deine Verbindung und versuche es erneut.", "error");
  } finally {
    state.isSigningIn = false;
    if (elements.teacherLoginSubmit) elements.teacherLoginSubmit.disabled = false;
  }
}

async function submitRegistration(event) {
  event.preventDefault();
  if (!elements.registrationForm.reportValidity()) return;
  if (!supabaseClient) {
    setMessage(elements.registrationMessage, "Die Datenbank ist nicht konfiguriert. Bitte später erneut versuchen.", "error");
    return;
  }
  if (!isElectionOpen()) {
    setMessage(elements.registrationMessage, isDeadlinePassed()
      ? "Die Projektwahl ist bereits beendet."
      : "Die Projektwahl ist derzeit geschlossen.", "error");
    renderProjects();
    return;
  }
  const ids = getSelectedProjectIds();
  if (new Set(ids.filter(Boolean)).size !== 3 || ids.some((id) => !id)) {
    setMessage(elements.registrationMessage, "Bitte wähle genau drei verschiedene Projektwünsche aus.", "error");
    return;
  }
  const grade = Number(elements.studentGrade?.value);
  const studentClass = cleanText(elements.studentClass?.value).toLowerCase();
  if (!new RegExp(`^${grade}[a-z0-9]{0,3}$`, "i").test(studentClass)) {
    setMessage(elements.registrationMessage, "Das Klassenkürzel muss mit deiner Klassenstufe beginnen, zum Beispiel 5a.", "error");
    elements.studentClass?.focus();
    return;
  }
  const eligibleIds = new Set(state.projects.filter((project) => (project.grades || []).includes(grade)).map((project) => project.id));
  if (ids.some((id) => !eligibleIds.has(id))) {
    setMessage(elements.registrationMessage, "Mindestens ein ausgewähltes Projekt passt nicht zu deiner Klassenstufe.", "error");
    return;
  }
  const user = getUser();
  const studentName = cleanText(elements.studentName?.value);
  const reason = cleanText(document.querySelector("#reason")?.value, true);
  if (!studentName || studentName.length > 120) {
    setMessage(elements.registrationMessage, "Bitte gib deinen Vor- und Nachnamen ein.", "error");
    elements.studentName?.focus();
    return;
  }
  const payload = {
    user_id: user?.id || null,
    schueler_name: studentName,
    schueler_klasse: studentClass,
    klassenstufe: grade,
    halbjahr: state.semester,
    projekt_1_halbjahr_1: ids[0],
    projekt_1_halbjahr_2: ids[1],
    projekt_1_halbjahr_3: ids[2],
    begruendung: reason || null
  };
  const submitButton = elements.registrationForm.querySelector('[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  setMessage(elements.registrationMessage, "Wünsche werden gespeichert …");

  const query = user
    ? supabaseClient.from("projekt_wuensche").upsert(payload, { onConflict: "user_id,halbjahr" })
    : supabaseClient.from("projekt_wuensche").insert(payload);
  const { error } = await query;

  if (error) {
    if (submitButton) submitButton.disabled = false;
    const duplicate = error.code === "23505";
    setMessage(elements.registrationMessage, duplicate
      ? "Für diesen Namen und diese Klasse wurde bereits eine Wahl abgegeben."
      : error.message?.includes("closed")
        ? "Die Projektwahl ist bereits beendet."
        : `Speichern fehlgeschlagen: ${error.message}`, "error");
    return;
  }
  elements.main?.querySelectorAll(":scope > section").forEach((section) => {
    if (section !== elements.submissionConfirmation && (!state.isTeacher || section !== elements.teacherPage)) {
      section.hidden = true;
    }
  });
  if (elements.submissionConfirmation) elements.submissionConfirmation.hidden = false;
  document.body.classList.add("submission-complete");
  const toast = document.getElementById("toast");
if (toast) {
  toast.hidden = false;
  setTimeout(() => { toast.hidden = true; }, 6000);
}

}
function renderTeacherProjects() {
  if (!elements.teacherProjectList) return;
  const assignedCounts = new Map();
  const wishCounts = new Map();
  state.submissions.forEach((submission) => {
    [submission.projekt_1_halbjahr_1, submission.projekt_1_halbjahr_2, submission.projekt_1_halbjahr_3]
      .forEach((projectId) => {
        if (projectId) wishCounts.set(projectId, (wishCounts.get(projectId) || 0) + 1);
      });
    if (submission.zugeteiltes_projekt) {
      assignedCounts.set(submission.zugeteiltes_projekt, (assignedCounts.get(submission.zugeteiltes_projekt) || 0) + 1);
    }
  });
  const projects = state.teacherProjects.filter((project) => project.status === "approved");
  elements.teacherProjectList.innerHTML = projects.length ? projects.map((project) => {
    const taken = assignedCounts.get(project.id) || 0;
    return `<article class="teacher-project" data-project-id="${escapeHtml(project.id)}">
      <div><h3>${escapeHtml(project.name)}</h3><p>Klassen ${(project.grades || []).map(escapeHtml).join(", ")} · ${wishCounts.get(project.id) || 0} Wünsche · ${taken} / ${project.max_capacity} Plätze belegt</p></div>
      <label>Raum / Treffpunkt <input type="text" maxlength="100" value="${escapeHtml(project.room || "")}" data-room="${escapeHtml(project.id)}"></label>
      <label>Max. Plätze <input type="number" min="${taken}" max="500" value="${project.max_capacity}" data-capacity="${escapeHtml(project.id)}"></label>
      <button type="button" class="secondary-button" data-save-capacity="${escapeHtml(project.id)}">Kapazität speichern</button>
      <label class="toggle-label"><input type="checkbox" data-toggle-project="${escapeHtml(project.id)}" ${project.is_active ? "checked" : ""}> Für Schüler:innen sichtbar</label>
      <button type="button" class="secondary-button" data-export-project="${escapeHtml(project.id)}">Teilnehmende als CSV</button>
    </article>`;
  }).join("") : '<p class="muted">Noch keine freigegebenen Projekte für dieses Halbjahr.</p>';

  const proposals = state.teacherProjects.filter((project) => project.status === "pending");
  if (elements.proposalList) {
    elements.proposalList.innerHTML = proposals.length ? proposals.map((project) =>
      `<article class="proposal-review"><div><h3>${escapeHtml(project.name)}</h3><p>Projektwunsch für Klassen ${(project.grades || []).map(escapeHtml).join(", ")} · vorgeschlagen von ${escapeHtml(project.proposer_name || "Schüler:in")} (${escapeHtml(project.proposer_class || "Klasse unbekannt")})</p><p>${escapeHtml(project.description || "")}</p></div>
      ${project.wants_to_lead ? `<p><strong>Leitung gewünscht:</strong> ${escapeHtml(project.leader_name)} (${escapeHtml(String(project.leader_age))} J., Klasse ${escapeHtml(project.leader_class)})${project.co_leaders ? ` – Mitstreiter: ${escapeHtml(project.co_leaders)}` : ""}</p>` : "<p><em>Nur Projektidee (keine eigene Leitung)</em></p>"}
      <div class="proposal-review-actions"><button type="button" class="approve" data-review-proposal="${escapeHtml(project.id)}" data-decision="approve">Freigeben</button>
      <button type="button" class="reject" data-review-proposal="${escapeHtml(project.id)}" data-decision="reject">Ablehnen</button></div></article>`
    ).join("") : '<p class="muted">Keine neuen Projektvorschläge.</p>';
  }
  if (elements.lateStudentProject) {
    const selected = elements.lateStudentProject.value;
    const grade = Number(elements.lateStudentForm?.elements.klassenstufe?.value);
    const options = state.teacherProjects.filter((project) =>
      project.status === "approved" && project.is_active
        && (!grade || (project.grades || []).includes(grade))
    );
    elements.lateStudentProject.innerHTML = `<option value="">Noch nicht zuweisen</option>${options.map((project) =>
      `<option value="${escapeHtml(project.id)}">${escapeHtml(project.name)}</option>`
    ).join("")}`;
    if (options.some((project) => project.id === selected)) elements.lateStudentProject.value = selected;
  }
}

function renderElectionOverview() {
  if (!elements.electionOverview) return;
  const byGrade = new Map([5, 6, 7, 8].map((grade) => [grade, 0]));
  const ballots = state.submissions.filter((submission) =>
    submission.projekt_1_halbjahr_1 || submission.projekt_1_halbjahr_2 || submission.projekt_1_halbjahr_3
  );
  ballots.forEach((submission) => {
    const grade = Number(submission.klassenstufe);
    if (byGrade.has(grade)) byGrade.set(grade, byGrade.get(grade) + 1);
  });
  const total = ballots.length;
  const assigned = ballots.filter((submission) => submission.zugeteiltes_projekt).length;
  elements.electionOverview.innerHTML = `
    <article class="election-stat election-stat-total">
      <strong>${total}</strong><span>Wahlzettel eingegangen</span>
      <small>${assigned} bereits zugeteilt · ${total - assigned} noch offen</small>
    </article>
    ${[...byGrade].map(([grade, count]) => `
      <article class="election-stat">
        <strong>${count}</strong><span>Klasse ${grade}</span>
      </article>
    `).join("")}`;

  if (elements.classCompleteness) {
    const classCounts = new Map();
    ballots.forEach((submission) => {
      const label = submission.schueler_klasse || String(submission.klassenstufe || "");
      if (label) classCounts.set(label, (classCounts.get(label) || 0) + 1);
    });
    const classes = [...classCounts].sort(([a], [b]) => a.localeCompare(b, "de", { numeric: true }));
    elements.classCompleteness.innerHTML = classes.length
      ? `<h4>Wahlen nach Klasse</h4>${classes.map(([label, count]) =>
        `<span class="class-count">${escapeHtml(label)}: <strong>${count}</strong> Wahlen eingegangen</span>`
      ).join("")}`
      : '<p class="muted">Noch keine Wahlen eingegangen.</p>';
  }
}

function studentLastName(name) {
  const parts = cleanText(name).split(" ");
  return parts.length > 1 ? parts.slice(1).join(" ") : parts[0] || "";
}

function sortStudentsByLastName(rows) {
  return [...rows].sort((a, b) =>
    studentLastName(a.schueler_name).localeCompare(studentLastName(b.schueler_name), "de")
      || String(a.schueler_name || "").localeCompare(String(b.schueler_name || ""), "de")
  );
}

function renderPrintRosters() {
  if (!elements.printRosters) return;
  const projectsById = new Map(state.teacherProjects.map((project) => [project.id, project]));
  const assigned = state.submissions.filter((row) => row.zugeteiltes_projekt);
  const classes = new Map();
  assigned.forEach((row) => {
    const className = row.schueler_klasse || String(row.klassenstufe);
    if (!classes.has(className)) classes.set(className, []);
    classes.get(className).push(row);
  });
  let copyIndex = 0;
  const tableFor = (rows, projectList = false) => {
    const index = copyIndex++;
    const body = sortStudentsByLastName(rows).map((row) => {
      const project = projectsById.get(row.zugeteiltes_projekt);
      const cells = projectList
        ? [row.schueler_name, row.schueler_klasse || row.klassenstufe]
        : [row.schueler_name, project?.name || row.zugeteiltes_projekt, project?.room || "–"];
      return `<tr>${cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`;
    }).join("");
    const headers = projectList ? ["Schülername", "Klasse"] : ["Schülername", "Zugewiesenes Projekt", "Raum / Treffpunkt"];
    return `<table data-copy-table="${index}"><thead><tr>${headers.map((header) => `<th>${header}</th>`).join("")}</tr></thead><tbody>${body || `<tr><td colspan="${headers.length}">Noch keine Zuteilungen</td></tr>`}</tbody></table>`;
  };
  const classLists = [...classes].sort(([a], [b]) => a.localeCompare(b, "de", { numeric: true })).map(([className, rows]) =>
    `<article class="print-list class-print-list"><h2>Klasse ${escapeHtml(className)}</h2>${tableFor(rows)}<button type="button" class="secondary-button copy-list" data-copy-index="${copyIndex - 1}">Liste kopieren</button></article>`
  ).join("");
  const projectLists = state.teacherProjects
    .filter((project) => project.status === "approved")
    .sort((a, b) => a.name.localeCompare(b.name, "de"))
    .map((project) => {
      const rows = assigned.filter((row) => row.zugeteiltes_projekt === project.id);
      const table = tableFor(rows, true);
      return `<article class="print-list project-print-list"><h2>${escapeHtml(project.name)} · Klasse${rows.length === 1 ? "" : "n"}</h2>${table}<button type="button" class="secondary-button copy-list" data-copy-index="${copyIndex - 1}">Liste kopieren</button></article>`;
    }).join("");
  elements.printRosters.innerHTML = `<h2 class="print-title">GTS-Projektzuteilung · ${state.semester}. Halbjahr</h2><h2 class="print-section-title">Klassenlisten</h2>${classLists || '<p class="muted">Keine Klassen mit Zuteilungen.</p>'}<h2 class="print-section-title">Teilnehmerlisten nach Projekt</h2>${projectLists}`;
  elements.printRostersButton.hidden = false;
}

async function copyRosterList(index) {
  const table = elements.printRosters?.querySelector(`[data-copy-table="${CSS.escape(index)}"]`);
  if (!table) return;
  const plain = [...table.rows].map((row) =>
    [...row.cells].map((cell) => cell.textContent.trim()).join("\t")
  ).join("\n");
  try {
    if (navigator.clipboard?.write && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([table.outerHTML], { type: "text/html" }),
        "text/plain": new Blob([plain], { type: "text/plain" })
      })]);
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plain);
    } else {
      throw new Error("Die Zwischenablage ist in diesem Browser nicht verfügbar.");
    }
    setMessage(elements.teacherStatus, "Liste wurde in die Zwischenablage kopiert.", "success");
  } catch (error) {
    setMessage(elements.teacherStatus, `Kopieren nicht möglich: ${error.message}`, "error");
  }
}

function renderAssignments() {
  if (!elements.assignmentTable) return;
  const rows = [...state.submissions].sort((a, b) =>
    String(a.schueler_klasse || "").localeCompare(String(b.schueler_klasse || ""), "de", { numeric: true })
      || studentLastName(a.schueler_name).localeCompare(studentLastName(b.schueler_name), "de")
  );
  if (!rows.length) {
    elements.assignmentTable.innerHTML = '<p class="teacher-empty">Für dieses Halbjahr gibt es noch keine Anmeldungen.</p>';
    return;
  }
  const assignableProjects = state.teacherProjects.filter((project) => project.status === "approved" && project.is_active);
  const currentSearch = document.querySelector("#assignmentSearch")?.value || "";
  const currentGrade = document.querySelector("#assignmentGradeFilter")?.value || "all";

  elements.assignmentTable.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px;">
      <input type="search" id="assignmentSearch" placeholder="Schüler:in suchen …" value="${escapeHtml(currentSearch)}" style="padding:8px 12px; border:1px solid #cbd5e1; border-radius:8px; min-width:200px;">
      <select id="assignmentGradeFilter" style="padding:8px 12px; border:1px solid #cbd5e1; border-radius:8px;">
        <option value="all" ${currentGrade === "all" ? "selected" : ""}>Alle Klassen</option>
        <option value="5" ${currentGrade === "5" ? "selected" : ""}>Klasse 5</option>
        <option value="6" ${currentGrade === "6" ? "selected" : ""}>Klasse 6</option>
        <option value="7" ${currentGrade === "7" ? "selected" : ""}>Klasse 7</option>
        <option value="8" ${currentGrade === "8" ? "selected" : ""}>Klasse 8</option>
        <option value="unassigned" ${currentGrade === "unassigned" ? "selected" : ""}>Noch nicht zugeteilt</option>
      </select>
      <button type="button" id="resetAllAssignmentsBtn" class="secondary-button" style="color:#dc2626; border-color:#dc2626; margin-left:auto;">Alle Zuteilungen zurücksetzen</button>
    </div>
    <table class="teacher-table"><thead><tr><th>Schüler:in</th><th>Klasse</th><th>1. Wunsch</th><th>2. Wunsch</th><th>3. Wunsch</th><th>Begründung</th><th>Zuteilung</th></tr></thead><tbody>${rows.map((row) => {
    const choices = [row.projekt_1_halbjahr_1, row.projekt_1_halbjahr_2, row.projekt_1_halbjahr_3];
    const reason = row.begruendung || "";
    const nameStr = String(row.schueler_name || row.user_id || "Unbekannt");
    const gradeStr = String(row.schueler_klasse || row.klassenstufe || "");
    const isUnassigned = !row.zugeteiltes_projekt;

    const matchesSearch = !currentSearch || nameStr.toLowerCase().includes(currentSearch.toLowerCase());
    const matchesGrade = currentGrade === "all"
      || (currentGrade === "unassigned" && isUnassigned)
      || gradeStr === currentGrade;
    const hiddenStyle = (!matchesSearch || !matchesGrade) ? ' style="display:none;"' : "";

    return `<tr${hiddenStyle}><td>${escapeHtml(nameStr)}</td><td>${escapeHtml(gradeStr || "–")}</td>
      ${choices.map((id) => `<td>${escapeHtml(projectTitle(id))}</td>`).join("")}
      <td>${reason ? `<span class="reason-highlight" title="${escapeHtml(reason)}">${escapeHtml(reason)}</span>` : "–"}</td>
      <td><select data-assignment="${escapeHtml(row.id)}"><option value="">Noch nicht zugeteilt</option>${assignableProjects.map((project) => {
        const assignedCount = state.submissions.filter((submission) => submission.zugeteiltes_projekt === project.id).length;
        const fullForThisStudent = assignedCount >= project.max_capacity && row.zugeteiltes_projekt !== project.id;
        return `<option value="${escapeHtml(project.id)}" ${project.id === row.zugeteiltes_projekt ? "selected" : ""} ${fullForThisStudent ? "disabled" : ""}>${escapeHtml(project.name)}${fullForThisStudent ? " (voll)" : ""}</option>`;
      }
      ).join("")}</select></td></tr>`;
  }).join("")}</tbody></table>`;

  const searchInput = document.querySelector("#assignmentSearch");
  const gradeSelect = document.querySelector("#assignmentGradeFilter");
  const resetBtn = document.querySelector("#resetAllAssignmentsBtn");

  const applyFilter = () => {
    const q = (searchInput?.value || "").toLowerCase();
    const g = gradeSelect?.value || "all";
    elements.assignmentTable.querySelectorAll("tbody tr").forEach((tr) => {
      const nameText = tr.children[0]?.textContent.toLowerCase() || "";
      const gradeText = tr.children[1]?.textContent.trim() || "";
      const selectVal = tr.querySelector("select")?.value || "";
      const okSearch = !q || nameText.includes(q);
      const okGrade = g === "all" || (g === "unassigned" && !selectVal) || gradeText === g;
      tr.style.display = (okSearch && okGrade) ? "" : "none";
    });
  };

  searchInput?.addEventListener("input", applyFilter);
  gradeSelect?.addEventListener("change", applyFilter);
  resetBtn?.addEventListener("click", async () => {
    if (!window.confirm(`Wirklich ALLE Zuteilungen im ${state.semester}. Halbjahr zurücksetzen?`)) return;
    resetBtn.disabled = true;
    resetBtn.textContent = "Wird zurückgesetzt …";
    const { error } = await supabaseClient
      .from("projekt_wuensche")
      .update({ zugeteiltes_projekt: null })
      .eq("halbjahr", state.semester);
    if (error) {
      setMessage(elements.assignmentMessage, `Zurücksetzen fehlgeschlagen: ${error.message}`, "error");
      resetBtn.disabled = false;
      resetBtn.textContent = "Alle Zuteilungen zurücksetzen";
      return;
    }
    setMessage(elements.assignmentMessage, "Alle Zuteilungen wurden zurückgesetzt.", "success");
    await loadTeacherDashboard();
  });
}

async function loadTeacherDashboard() {
  if (!state.isTeacher || !supabaseClient) return false;
  const semester = Number(elements.teacherSemester?.value || state.semester);
  const requestId = ++teacherRequestId;
  setMessage(elements.teacherStatus, "Lehrerdaten werden geladen …");
  const [projectsResult, submissionsResult, electionResult] = await Promise.all([
    supabaseClient.from("projects").select("*").eq("halbjahr", semester).order("name"),
    supabaseClient.from("projekt_wuensche").select("*").eq("halbjahr", semester),
    supabaseClient.from("gts_settings").select("halbjahr, election_open").eq("halbjahr", semester).maybeSingle()
  ]);
  if (requestId !== teacherRequestId) return;
  if (projectsResult.error || submissionsResult.error || electionResult.error) {
    const error = projectsResult.error || submissionsResult.error || electionResult.error;
    state.semester = semester;
    state.teacherProjects = [];
    state.submissions = [];
    renderElectionOverview();
    renderTeacherProjects();
    renderAssignments();
    setMessage(elements.teacherStatus, `Lehrerdaten konnten nicht geladen werden: ${error.message}`, "error");
    return false;
  }
  state.teacherProjects = projectsResult.data || [];
  state.submissions = submissionsResult.data || [];
  state.semester = semester;
  state.electionOpen = electionResult.data?.election_open === true;
  if (elements.electionOpenToggle) {
    elements.electionOpenToggle.checked = isElectionOpen();
    elements.electionOpenToggle.disabled = isDeadlinePassed();
  }
  if (elements.electionStatus) elements.electionStatus.textContent = isDeadlinePassed()
    ? "Die Wahl ist wegen des erreichten Enddatums beendet."
    : state.electionOpen ? "Die Wahl ist geöffnet." : "Die Wahl ist geschlossen.";
  elements.semesterButtons.forEach((button) => {
    const active = Number(button.dataset.semester) === semester;
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("active", active);
  });
  const projectSemesterField = elements.teacherProjectForm?.querySelector('[name="halbjahr"]');
  if (projectSemesterField) projectSemesterField.value = String(semester);
  await fetchStudentProjects();
  await loadStudentPreferences();
  renderElectionOverview();
  renderTeacherProjects();
  renderAssignments();
  renderPrintRosters();
  setMessage(elements.teacherStatus, `Daten für das ${semester}. Halbjahr geladen.`, "success");
  return true;
}

async function setElectionOpen(isOpen) {
  if (!state.isTeacher || !supabaseClient) return;
  if (isOpen && isDeadlinePassed()) {
    if (elements.electionOpenToggle) {
      elements.electionOpenToggle.checked = false;
      elements.electionOpenToggle.disabled = true;
    }
    setMessage(elements.teacherStatus, "Das konfigurierte Enddatum ist erreicht. Die Wahl kann nicht wieder geöffnet werden.", "error");
    renderProjects();
    return;
  }
  if (elements.electionOpenToggle) elements.electionOpenToggle.disabled = true;
  const { error } = await supabaseClient.from("gts_settings")
    .update({ election_open: isOpen })
    .eq("halbjahr", state.semester);
  if (error) {
    if (elements.electionOpenToggle) elements.electionOpenToggle.checked = isElectionOpen();
    setMessage(elements.teacherStatus, `Wahlstatus konnte nicht geändert werden: ${error.message}`, "error");
  } else {
    state.electionOpen = isOpen;
    if (elements.electionStatus) elements.electionStatus.textContent = isOpen ? "Die Wahl ist geöffnet." : "Die Wahl ist geschlossen.";
    setMessage(elements.teacherStatus, isOpen ? "Die Wahl wurde geöffnet." : "Die Wahl wurde geschlossen.", "success");
    renderProjects();
  }
  if (elements.electionOpenToggle) elements.electionOpenToggle.disabled = false;
}

async function createProject(event) {
  event.preventDefault();
  if (!state.isTeacher) return;
  const form = event.currentTarget;
  const formData = new FormData(form);
  const grades = [...form.querySelectorAll('input[name="grades"]:checked')].map((input) => Number(input.value));
  if (!grades.length) {
    setMessage(elements.teacherStatus, "Bitte wähle mindestens eine Klassenstufe.", "error");
    return;
  }
  const capacity = Number(formData.get("max_capacity"));
  const { error } = await supabaseClient.from("projects").insert({
    id: crypto.randomUUID(),
    name: cleanText(formData.get("name")),
    description: cleanText(formData.get("description"), true),
    room: cleanText(formData.get("room")),
    teacher_name: String(formData.get("teacher_name") || "").trim() || null,
    grades,
    halbjahr: Number(formData.get("halbjahr") || state.semester),
    max_capacity: capacity,
    is_active: true,
    status: "approved",
    created_by: getUser().id
  });
  if (error) {
    setMessage(elements.teacherStatus, `Projekt konnte nicht angelegt werden: ${error.message}`, "error");
    return;
  }
  form.reset();
  if (elements.teacherSemester) elements.teacherSemester.value = String(state.semester);
  await loadTeacherDashboard();
}

async function submitProposal(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitBtn = form.querySelector('button[type="submit"]');

  const formData = new FormData(form);
  const grades = [...form.querySelectorAll('input[name="proposal-grades"]:checked')].map((el) => Number(el.value));
  const proposerName = cleanText(formData.get("proposer_name"));
  const proposerClass = cleanText(formData.get("proposer_class")).toLowerCase();
  if (!grades.length) {
    setMessage(elements.proposalMessage, "Bitte wähle mindestens eine Klassenstufe.", "error");
    return;
  }
  if (!proposerName || proposerName.length > 120) {
    setMessage(elements.proposalMessage, "Bitte trage deinen Namen ein.", "error");
    return;
  }
  if (!/^[5-8][a-z0-9]{0,3}$/i.test(proposerClass)) {
    setMessage(elements.proposalMessage, "Bitte trage eine gültige Klasse ein, zum Beispiel 5a.", "error");
    return;
  }
  if (!supabaseClient) {
    setMessage(elements.proposalMessage, "Die Datenbank ist nicht konfiguriert. Bitte später erneut versuchen.", "error");
    return;
  }

  const wantsToLead = formData.get("wants_to_lead") === "true";
  const leaderName = String(formData.get("leader_name") || "").trim();
  const leaderAgeRaw = String(formData.get("leader_age") || "").trim();
  const leaderClass = String(formData.get("leader_class") || "").trim();
  const coLeaders = String(formData.get("co_leaders") || "").trim();

  if (wantsToLead && (!leaderName || !leaderAgeRaw || !leaderClass)) {
    setMessage(elements.proposalMessage, "Bitte gib Name, Alter und Klasse an, wenn du das Projekt leiten möchtest.", "error");
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Wird eingereicht …";
  }

  const { error } = await supabaseClient.from("projects").insert({
    id: crypto.randomUUID(),
    name: cleanText(formData.get("name")),
    description: cleanText(formData.get("description"), true),
    room: "",
    grades,
    halbjahr: state.semester,
    max_capacity: 0,
    is_active: false,
    status: "pending",
    proposed_by: state.session?.user?.id || null,
    proposer_name: proposerName,
    proposer_class: proposerClass,
    wants_to_lead: wantsToLead,
    leader_name: wantsToLead ? leaderName : null,
    leader_age: wantsToLead ? Number(leaderAgeRaw) : null,
    leader_class: wantsToLead ? leaderClass : null,
    co_leaders: wantsToLead ? coLeaders : null
  });

  if (error) {
    setMessage(elements.proposalMessage, `Vorschlag konnte nicht gesendet werden: ${error.message}`, "error");
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Vorschlag einreichen";
    }
    return;
  }

  form.reset();
  const wantsInput = document.getElementById("wantsToLead");
  if (wantsInput) wantsInput.value = "false";
  const leaderFields = document.getElementById("leaderFields");
  if (leaderFields) leaderFields.style.display = "none";

  // Button grün färben und Bestätigung anzeigen
  if (submitBtn) {
    submitBtn.textContent = "✓ Vorschlag eingereicht!";
    submitBtn.style.setProperty("background", "#16a34a", "important");
    submitBtn.style.setProperty("color", "#ffffff", "important");
    submitBtn.disabled = true;
  }

  // Zusätzliche grüne Hinweisbox unter dem Formular
  if (elements.proposalMessage) {
    elements.proposalMessage.hidden = false;
    elements.proposalMessage.textContent = "✓ Deine Projektidee wurde erfolgreich an die Lehrkräfte abgeschickt!";
    elements.proposalMessage.style.cssText = "display:block !important; background:#dcfce7 !important; color:#166534 !important; padding:12px; border-radius:8px; font-weight:bold; margin-top:10px;";
  }

  setTimeout(() => {
    if (submitBtn) {
      submitBtn.textContent = "Vorschlag einreichen";
      submitBtn.style.removeProperty("background");
      submitBtn.style.removeProperty("color");
      submitBtn.disabled = false;
    }
  }, 5000);
}
async function reviewProposal(projectId, decision) {
  const update = decision === "approve"
    ? { status: "approved", is_active: true, max_capacity: 15 }
    : { status: "rejected", is_active: false };
  const { error } = await supabaseClient.from("projects").update(update).eq("id", projectId);
  if (error) {
    setMessage(elements.teacherStatus, `Vorschlag konnte nicht bearbeitet werden: ${error.message}`, "error");
    return;
  }
  await loadTeacherDashboard();
}

async function saveCapacity(projectId) {
  const input = document.querySelector(`[data-capacity="${CSS.escape(projectId)}"]`);
  const roomInput = document.querySelector(`[data-room="${CSS.escape(projectId)}"]`);
  const capacity = Number(input?.value);
  const assigned = state.submissions.filter((row) => row.zugeteiltes_projekt === projectId).length;
  if (!Number.isInteger(capacity) || capacity < assigned || capacity < 0) {
    setMessage(elements.teacherStatus, `Die Kapazität muss mindestens ${assigned} und darf höchstens 500 betragen.`, "error");
    return;
  }
  const { error } = await supabaseClient.from("projects").update({
    max_capacity: capacity,
    room: cleanText(roomInput?.value)
  }).eq("id", projectId);
  if (error) {
    setMessage(elements.teacherStatus, `Kapazität konnte nicht gespeichert werden: ${error.message}`, "error");
    return;
  }
  await loadTeacherDashboard();
}

async function toggleProject(projectId, isActive) {
  const { error } = await supabaseClient.from("projects").update({ is_active: isActive }).eq("id", projectId);
  if (error) {
    setMessage(elements.teacherStatus, `Projektstatus konnte nicht geändert werden: ${error.message}`, "error");
    return;
  }
  await loadTeacherDashboard();
}

async function assignProject(submissionId, projectId) {
  setMessage(elements.assignmentMessage, "Zuteilung wird gespeichert …");
  const { error } = await supabaseClient.from("projekt_wuensche")
    .update({ zugeteiltes_projekt: projectId || null })
    .eq("id", submissionId);
  if (error) {
    setMessage(elements.assignmentMessage, `Zuteilung fehlgeschlagen: ${error.message}`, "error");
    await loadTeacherDashboard();
    return;
  }

  setMessage(elements.assignmentMessage, "Zuteilung gespeichert.", "success");
  await loadTeacherDashboard();
}

async function addLateStudent(event) {
  event.preventDefault();
  if (!state.isTeacher || !event.currentTarget.reportValidity()) return;
  const form = event.currentTarget;
  const values = new FormData(form);
  const grade = Number(values.get("klassenstufe"));
  const className = cleanText(values.get("schueler_klasse")).toLowerCase();
  const name = cleanText(values.get("schueler_name"));
  if (!name || !new RegExp(`^${grade}[a-z0-9]{0,3}$`, "i").test(className)) {
    setMessage(elements.lateStudentMessage, "Bitte Vor- und Nachnamen sowie ein gültiges Klassenkürzel angeben.", "error");
    return;
  }
  const projectId = String(values.get("zugeteiltes_projekt") || "");
  const payload = {
    user_id: null,
    schueler_name: name,
    schueler_klasse: className,
    klassenstufe: grade,
    halbjahr: state.semester,
    begruendung: null,
    projekt_1_halbjahr_1: null,
    projekt_1_halbjahr_2: null,
    projekt_1_halbjahr_3: null,
    zugeteiltes_projekt: projectId || null
  };
  setMessage(elements.lateStudentMessage, "Eintrag wird gespeichert …");
  const { error } = await supabaseClient.from("projekt_wuensche").insert(payload);
  if (error) {
    setMessage(elements.lateStudentMessage, error.code === "23505"
      ? "Für diesen Namen und diese Klasse gibt es bereits einen Eintrag."
      : `Eintrag konnte nicht gespeichert werden: ${error.message}`, "error");
    return;
  }
  form.reset();
  setMessage(elements.lateStudentMessage, "Nachzügler:in wurde gespeichert.", "success");
  await loadTeacherDashboard();
}
function downloadProjectCsv(projectId) {
  const project = state.teacherProjects.find((item) => item.id === projectId);
  const rows = state.submissions.filter((row) => row.zugeteiltes_projekt === projectId);
  const quote = (value) => {
    const cell = String(value ?? "");
    const safeCell = /^[\t\r ]*[=+\-@]/.test(cell) ? `'${cell}` : cell;
    return `"${safeCell.replace(/"/g, '""')}"`;
  };
  const csv = [
    ["Name", "Klasse", "Projekt", "Raum / Treffpunkt", "Halbjahr"],
    ...sortStudentsByLastName(rows).map((row) => [
      row.schueler_name || "",
      row.schueler_klasse || row.klassenstufe || "",
      project?.name || "",
      project?.room || "",
      row.halbjahr
    ])
  ].map((row) => row.map(quote).join(";")).join("\r\n");
  const projectFileName = (project?.name || "projekt").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  downloadCsv(csv, `${projectFileName}-halbjahr-${state.semester}.csv`);
}

function buildAutomaticAssignments(submissions, projects) {
  const projectById = new Map(projects
    .filter((project) => project.status === "approved" && project.is_active)
    .map((project) => [project.id, project]));
  const remainingCapacity = new Map([...projectById].map(([id, project]) => [
    id,
    Math.max(0, Number(project.max_capacity) - submissions.filter((row) => row.zugeteiltes_projekt === id).length)
  ]));
  const assignments = [];
  let remaining = submissions.filter((row) => !row.zugeteiltes_projekt);

  for (let rank = 0; rank < 3; rank += 1) {
    for (let index = remaining.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [remaining[index], remaining[swapIndex]] = [remaining[swapIndex], remaining[index]];
    }
    const stillUnassigned = [];
    for (const submission of remaining) {
      const choice = [
        submission.projekt_1_halbjahr_1,
        submission.projekt_1_halbjahr_2,
        submission.projekt_1_halbjahr_3
      ][rank];
      const project = projectById.get(choice);
      const seats = remainingCapacity.get(choice) || 0;
      if (project && (project.grades || []).includes(Number(submission.klassenstufe)) && seats > 0) {
        assignments.push({ submission, project });
        remainingCapacity.set(choice, seats - 1);
      } else {
        stillUnassigned.push(submission);
      }
    }
    remaining = stillUnassigned;
  }
  return { assignments, unassignedCount: remaining.length };
}

async function runAutomaticAssignment() {
  if (!state.isTeacher || !supabaseClient) return;
  const pending = state.submissions.filter((submission) => !submission.zugeteiltes_projekt);
  if (!pending.length) {
    setMessage(elements.automaticAssignmentMessage, "Alle Anmeldungen sind bereits zugeteilt.", "success");
    return;
  }
  if (!window.confirm(`Automatische Zuteilung für ${pending.length} noch nicht zugeteilte Anmeldungen starten? Erstwünsche werden zuerst berücksichtigt. Bei gleichrangigen Wünschen entscheidet eine zufällige Reihenfolge. Bereits manuell zugeteilte Schüler:innen bleiben unverändert.`)) {
    return;
  }

  const { assignments } = buildAutomaticAssignments(state.submissions, state.teacherProjects);
  if (!assignments.length) {
    setMessage(elements.automaticAssignmentMessage, "Es konnten keine Wünsche zugeteilt werden. Prüfe aktive Projekte und freie Plätze.", "error");
    return;
  }

  elements.automaticAssignmentButton.disabled = true;
  state.automaticAssignmentRunning = true;
  if (elements.teacherSemester) elements.teacherSemester.disabled = true;
  elements.semesterButtons.forEach((button) => { button.disabled = true; });
  setMessage(elements.automaticAssignmentMessage, `Zuteilung läuft: 0 von ${assignments.length} …`);
  let completed = 0;
  let skipped = 0;
  let failure = null;
  for (const { submission, project } of assignments) {
    const { data, error } = await supabaseClient.from("projekt_wuensche")
      .update({ zugeteiltes_projekt: project.id })
      .eq("id", submission.id)
      .is("zugeteiltes_projekt", null)
      .select("id");
    if (error) {
      failure = error;
      break;
    }
    if (!data?.length) {
      skipped += 1;
      continue;
    }
    completed += 1;
    setMessage(elements.automaticAssignmentMessage, `Zuteilung läuft: ${completed} von ${assignments.length} …`);
  }

  const dashboardRefreshed = await loadTeacherDashboard();
  state.automaticAssignmentRunning = false;
  if (elements.teacherSemester) elements.teacherSemester.disabled = false;
  elements.semesterButtons.forEach((button) => { button.disabled = false; });
  elements.automaticAssignmentButton.disabled = false;
  if (failure) {
    setMessage(elements.automaticAssignmentMessage, `${completed} Zuteilungen wurden gespeichert; dann trat ein Fehler auf: ${failure.message}. Bereits gespeicherte Zuteilungen bleiben erhalten.`, "error");
    return;
  }
  if (!dashboardRefreshed) {
    setMessage(elements.automaticAssignmentMessage, `${completed} Zuteilungen wurden gespeichert. Die aktuelle Übersicht konnte nicht neu geladen werden; bitte aktualisieren.`, "error");
    return;
  }
  const notAssigned = state.submissions.filter((submission) => !submission.zugeteiltes_projekt).length;
  setMessage(elements.automaticAssignmentMessage, `${completed} Schüler:innen wurden automatisch zugeteilt. ${skipped ? `${skipped} zwischenzeitlich geänderte Anmeldung(en) wurden übersprungen. ` : ""}${notAssigned} bleiben ohne Zuteilung, weil Wünsche oder freie Plätze fehlen. Manuelle Änderungen sind weiterhin möglich.`, "success");
}

function exportAllCsv() {
  const projectsById = new Map(state.teacherProjects.map((project) => [project.id, project.name]));
  const sortedRows = [...state.submissions].sort((a, b) =>
    String(a.schueler_klasse || a.klassenstufe || "").localeCompare(
      String(b.schueler_klasse || b.klassenstufe || ""), "de", { numeric: true }
    ) || studentLastName(a.schueler_name).localeCompare(studentLastName(b.schueler_name), "de")
  );
  const quote = (value) => {
    const cell = String(value ?? "");
    const safeCell = /^[\t\r ]*[=+\-@]/.test(cell) ? `'${cell}` : cell;
    return `"${safeCell.replace(/"/g, '""')}"`;
  };
  const csv = [
    ["Klasse", "Name", "1. Wunsch", "2. Wunsch", "3. Wunsch", "Zugewiesenes Projekt", "Raum / Treffpunkt", "Begründung", "Halbjahr"],
    ...sortedRows.map((row) => [
      row.schueler_klasse || row.klassenstufe,
      row.schueler_name,
      projectsById.get(row.projekt_1_halbjahr_1) || row.projekt_1_halbjahr_1,
      projectsById.get(row.projekt_1_halbjahr_2) || row.projekt_1_halbjahr_2,
      projectsById.get(row.projekt_1_halbjahr_3) || row.projekt_1_halbjahr_3,
      projectsById.get(row.zugeteiltes_projekt) || "",
      projectsById.get(row.zugeteiltes_projekt)
        ? state.teacherProjects.find((project) => project.id === row.zugeteiltes_projekt)?.room || ""
        : "",
      row.begruendung || "",
      row.halbjahr
    ])
  ].map((row) => row.map(quote).join(";")).join("\r\n");
  downloadCsv(csv, `gts-gesamtliste-halbjahr-${state.semester}.csv`);
}

function downloadCsv(csv, filename) {
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function printRosters() {
  document.body.classList.add("print-rosters");
  const finishPrint = () => document.body.classList.remove("print-rosters");
  window.addEventListener("afterprint", finishPrint, { once: true });
  window.print();
  window.setTimeout(finishPrint, 30000);
}

function showQrDialog() {
  if (!state.isTeacher || !elements.qrDialog) return;
  elements.qrDialog.showModal();
}

function printQrCode() {
  document.body.classList.add("print-qr");
  const finishPrint = () => document.body.classList.remove("print-qr");
  window.addEventListener("afterprint", finishPrint, { once: true });
  window.print();
  window.setTimeout(finishPrint, 30000);
}

async function resetSchoolYear() {
  if (!state.isTeacher || !supabaseClient) return;
  const confirmed = window.confirm("Achtung: Alle Schülerwahlen und offenen Vorschläge werden unwiderruflich gelöscht. Projekte werden deaktiviert und die Wahl geschlossen. Fortfahren?");
  if (!confirmed) return;
  const confirmation = window.prompt('Zur Bestätigung genau "SCHULJAHR ZURÜCKSETZEN" eingeben:');
  if (confirmation !== "SCHULJAHR ZURÜCKSETZEN") {
    setMessage(elements.resetMessage, "Zurücksetzen abgebrochen; der Bestätigungstext stimmte nicht.", "error");
    return;
  }
  elements.resetSchoolYearButton.disabled = true;
  setMessage(elements.resetMessage, "Schuljahr wird zurückgesetzt …");
  const { error } = await supabaseClient.rpc("reset_gts_school_year", {
    p_confirmation: confirmation
  });
  elements.resetSchoolYearButton.disabled = false;
  if (error) {
    setMessage(elements.resetMessage, `Zurücksetzen fehlgeschlagen: ${error.message}`, "error");
    return;
  }
  setMessage(elements.resetMessage, "Wahlen gelöscht, Projekte deaktiviert und Wahl geschlossen.", "success");
  await loadTeacherDashboard();
}

async function changeSemester(semester) {
  if (state.automaticAssignmentRunning) return;
  state.semester = Number(semester);
  elements.semesterButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.semester) === state.semester));
    button.classList.toggle("active", Number(button.dataset.semester) === state.semester);
  });
  if (elements.teacherSemester) elements.teacherSemester.value = String(state.semester);
  await Promise.all([fetchStudentProjects(), fetchElectionStatus(state.semester)]);
  await loadStudentPreferences();
  if (state.isTeacher) {
    if (elements.teacherSemester) elements.teacherSemester.value = String(state.semester);
    await loadTeacherDashboard();
  }
}

function setupEventListeners() {
  elements.roleButtons.forEach((button) => button.addEventListener("click", async () => {
    if (button.dataset.roleChoice === "teacher") {
      if (state.isTeacher) {
        elements.teacherSection?.scrollIntoView({ behavior: "smooth" });
      } else {
        state.showTeacherLogin = true;
        updateAuthUi();
        elements.teacherPage?.scrollIntoView({ behavior: "smooth" });
        window.setTimeout(() => elements.teacherLoginEmail?.focus(), 250);
      }
      return;
    }
    state.showTeacherLogin = false;
    updateAuthUi();
    document.querySelector("#registration")?.scrollIntoView({ behavior: "smooth" });
  }));
  elements.semesterButtons.forEach((button) => button.addEventListener("click", () => changeSemester(button.dataset.semester)));
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-select-project]");
    if (!button || button.disabled) return;
    const current = getSelectedProjectIds();
    const existingIndex = current.indexOf(button.dataset.selectProject);
    if (existingIndex >= 0) current[existingIndex] = "";
    else {
      const emptyIndex = current.findIndex((id) => !id);
      if (emptyIndex < 0) return;
      current[emptyIndex] = button.dataset.selectProject;
    }
    setSelectedProjectIds(current);
  });
    elements.projectGrid?.addEventListener("click", async (event) => {
    const delBtn = event.target.closest("[data-delete-media-url]");
    if (!delBtn || !state.isTeacher || !supabaseClient) return;
    event.preventDefault();
    event.stopPropagation();
    if (!confirm("Möchtest du dieses Bild/Video wirklich löschen?")) return;

    const url = delBtn.dataset.deleteMediaUrl;
    const projectId = delBtn.dataset.deleteMediaProject;
    const marker = "/storage/v1/object/public/project-media/";
    const idx = url.indexOf(marker);
    if (idx === -1) return;
    const filePath = decodeURIComponent(url.slice(idx + marker.length));

    const { error } = await supabaseClient.storage
      .from("project-media")
      .remove([filePath]);

    if (error) {
      alert("Fehler beim Löschen: " + error.message);
      return;
    }

    const updated = (projectMedia.get(projectId) || []).filter((item) => item !== url);
    if (updated.length) projectMedia.set(projectId, updated);
    else projectMedia.delete(projectId);
  renderProjects();
  });
elements.projectGrid?.addEventListener("click", async (event) => {
  const card = event.target.closest(".project-card");
  if (card && !event.target.closest("button, input, label, video")) {
    const btn = card.querySelector("[data-select-project]");
    if (btn && !btn.disabled) {
      btn.click();
      return;
    }
  }
    const deleteProjectBtn = event.target.closest("[data-delete-project]");
    if (!deleteProjectBtn || !state.isTeacher) return;

    const projectId = deleteProjectBtn.dataset.deleteProject;
    if (!confirm("Möchtest du dieses Projekt wirklich endgültig löschen?")) return;

    if (supabaseClient) {
      const { error } = await supabaseClient
        .from("projects")
        .delete()
        .eq("id", projectId);

      if (error) {
        alert("Fehler beim Löschen: " + error.message);
        return;
      }
    }

    state.projects = (state.projects || []).filter((p) => String(p.id) !== String(projectId));
    renderProjects();
  });
  elements.projectGrid?.addEventListener("change", async (event) => {
    const input = event.target.closest("[data-media-project]");
    if (!input || !input.files?.length || !state.isTeacher) return;
    const projectId = input.dataset.mediaProject;
    const files = Array.from(input.files);

    if (supabaseClient) {
      for (const file of files) {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${projectId}/${Date.now()}_${cleanName}`;
        const { error } = await supabaseClient.storage
          .from("project-media")
          .upload(path, file, { upsert: true });
        if (error) {
          alert("Fehler beim Hochladen: " + error.message);
          return;
        }
      }
      await loadStoredProjectMedia();
    } else {
      projectMedia.set(projectId, files);
    }
    renderProjects();
  });
  elements.choiceFields.forEach((field, index) => field?.addEventListener("change", () => {
  selectedProjectIds[index] = field.value;
  const values = getSelectedProjectIds().filter(Boolean);
  if (new Set(values).size !== values.length) {
    const duplicate = values.find((value, idx) => values.indexOf(value) !== idx);
    const otherIndex = selectedProjectIds.findIndex((val, idx) => idx !== index && val === duplicate);
    if (otherIndex !== -1) selectedProjectIds[otherIndex] = "";
  }
  renderProjects();
}));
  elements.studentGrade?.addEventListener("change", () => {
    const grade = Number(elements.studentGrade.value);
    const eligibleIds = new Set(state.projects.filter((project) =>
      !grade || (project.grades || []).includes(grade)
    ).map((project) => project.id));
    const selected = getSelectedProjectIds().map((id) => eligibleIds.has(id) ? id : "");
    setSelectedProjectIds(selected);
  });
  document.querySelectorAll("[data-grade]").forEach((button) => button.addEventListener("click", () => {
    state.catalogGrade = button.dataset.grade;
    document.querySelectorAll("[data-grade]").forEach((item) => item.classList.toggle("active", item === button));
    renderProjects();
  }));
  elements.registrationForm?.addEventListener("submit", submitRegistration);
  elements.signOutButton?.addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();
    if (error) setMessage(elements.registrationMessage, `Abmeldung fehlgeschlagen: ${error.message}`, "error");
  });
  elements.teacherSignOutButton?.addEventListener("click", async () => {
    if (!supabaseClient) return;
    elements.teacherSignOutButton.disabled = true;
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      elements.teacherSignOutButton.disabled = false;
      setMessage(elements.teacherStatus, `Abmeldung fehlgeschlagen: ${error.message}`, "error");
      return;
    }
    window.location.reload();
  });
  elements.teacherLoginForm?.addEventListener("submit", signIn);
  elements.teacherSemester?.addEventListener("change", loadTeacherDashboard);
  elements.electionOpenToggle?.addEventListener("change", (event) => setElectionOpen(event.currentTarget.checked));
  elements.automaticAssignmentButton?.addEventListener("click", runAutomaticAssignment);
  elements.exportAllButton?.addEventListener("click", exportAllCsv);
  elements.lateStudentForm?.addEventListener("submit", addLateStudent);
  elements.lateStudentForm?.elements.klassenstufe?.addEventListener("change", renderTeacherProjects);
  elements.printRostersButton?.addEventListener("click", printRosters);
  elements.resetSchoolYearButton?.addEventListener("click", resetSchoolYear);
  elements.showQrButton?.addEventListener("click", showQrDialog);
  document.querySelector("#closeQrDialog")?.addEventListener("click", () => elements.qrDialog?.close());
  document.querySelector("#printQrButton")?.addEventListener("click", printQrCode);
  elements.assignmentTable?.addEventListener("click", (event) => {
    const copyButton = event.target.closest("[data-copy-index]");
    if (copyButton) copyRosterList(copyButton.dataset.copyIndex);
  });
  elements.printRosters?.addEventListener("click", (event) => {
    const copyButton = event.target.closest("[data-copy-index]");
    if (copyButton) copyRosterList(copyButton.dataset.copyIndex);
  });
  document.querySelector("#refreshTeacher")?.addEventListener("click", loadTeacherDashboard);
  elements.teacherProjectForm?.addEventListener("submit", createProject);
  elements.proposalForm?.addEventListener("submit", submitProposal);
  elements.teacherProjectList?.addEventListener("click", (event) => {
    const capacityButton = event.target.closest("[data-save-capacity]");
    const exportButton = event.target.closest("[data-export-project]");
    if (capacityButton) saveCapacity(capacityButton.dataset.saveCapacity);
    if (exportButton) downloadProjectCsv(exportButton.dataset.exportProject);
  });
  elements.teacherProjectList?.addEventListener("change", (event) => {
    const toggle = event.target.closest("[data-toggle-project]");
    if (toggle) toggleProject(toggle.dataset.toggleProject, toggle.checked);
  });
  elements.proposalList?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-review-proposal]");
    if (button) reviewProposal(button.dataset.reviewProposal, button.dataset.decision);
  });
  elements.assignmentTable?.addEventListener("change", (event) => {
    const select = event.target.closest("[data-assignment]");
    if (select) assignProject(select.dataset.assignment, select.value);
  });
}
async function loadStoredProjectMedia() {
  if (!supabaseClient) return;
  for (const project of state.projects || []) {
    const { data } = await supabaseClient.storage
      .from("project-media")
      .list(String(project.id), { sortBy: { column: "created_at", order: "desc" } });
    if (data?.length) {
      const urls = data
        .filter((item) => item.name && !item.name.startsWith("."))
        .map((item) => supabaseClient.storage.from("project-media").getPublicUrl(`${project.id}/${item.name}`).data.publicUrl);
      if (urls.length) projectMedia.set(String(project.id), urls);
    }
  }
}
async function initialize() {
  setupEventListeners();
  updateAuthUi();
  renderSchoolYearAndDeadline();
  renderProjects();
  window.setInterval(refreshDeadlineUi, 60000);
  if (!supabaseClient) {
    setMessage(elements.registrationMessage, "Supabase ist noch nicht konfiguriert.", "error");
    return;
  }
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => void handleAuthSession(session), 0);
  });
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) {
    setMessage(elements.registrationMessage, `Anmeldestatus konnte nicht geprüft werden: ${error.message}`, "error");
    return;
  }
  await handleAuthSession(data.session);
  await loadStoredProjectMedia();
  renderProjects();
}

initialize();
// --- 1. Projekt löschen im Lehrerbereich ---
elements.projectGrid?.addEventListener("click", async (event) => {
  const deleteProjectBtn = event.target.closest("[data-delete-project]");
  if (!deleteProjectBtn || !state.isTeacher || !supabaseClient) return;
  event.preventDefault();
  event.stopPropagation();
  const projectId = deleteProjectBtn.dataset.deleteProject;
  if (!confirm("Möchtest du dieses Projekt wirklich dauerhaft löschen?")) return;
  const { error } = await supabaseClient.from("projects").delete().eq("id", projectId);
  if (error) {
    alert("Projekt konnte nicht gelöscht werden: " + error.message);
  } else {
    await Promise.all([fetchStudentProjects(), loadTeacherDashboard()]);
  }
});

// --- 2. Bestätigungs-Popup beim Absenden der Wahl ---
elements.registrationForm?.addEventListener("submit", () => {
  window.setTimeout(() => {
    if (document.body.classList.contains("submission-complete")) {
      const toast = document.getElementById("toast");
      if (toast) {
        toast.hidden = false;
        setTimeout(() => { toast.hidden = true; }, 6000);
      }
    }
  }, 800);
});

// --- 3. Mehrsprachigkeit (DE / EN / UK / TR / AR) ---
const UI_TRANSLATIONS = {
  de: {
    heroTitle: "Finde dein neues Projekt.",
    heroSub: "Entdecke die Projekte und wähle deine drei Favoriten.",
    roleTitle: "Ich bin …",
    studentLabel: "Schüler:in",
    teacherLabel: "Lehrkraft",
    catalogTitle: "Finde dein Projekt",
    proposalTitle: "Projektidee vorschlagen",
    wishesTitle: "Projektwünsche",
    submitBtn: "Anmeldung absenden →",
    savedTitle: "Deine Wahl wurde gespeichert!"
  },
  en: {
    heroTitle: "Find your new project.",
    heroSub: "Explore the projects and pick your three favorites.",
    roleTitle: "I am …",
    studentLabel: "Student",
    teacherLabel: "Teacher",
    catalogTitle: "Find your project",
    proposalTitle: "Suggest a project idea",
    wishesTitle: "Your project choices",
    submitBtn: "Submit choices →",
    savedTitle: "Your choices have been saved!"
  },
  uk: {
    heroTitle: "Знайди свій новий проєкт.",
    heroSub: "Ознайомся з проєктами та обери три улюблені.",
    roleTitle: "Я …",
    studentLabel: "Учень / Учениця",
    teacherLabel: "Вчитель",
    catalogTitle: "Обери свій проєкт",
    proposalTitle: "Запропонувати ідею проєкту",
    wishesTitle: "Твої побажання",
    submitBtn: "Надіслати вибір →",
    savedTitle: "Твій вибір збережено!"
  },
  tr: {
    heroTitle: "Yeni projeni bul.",
    heroSub: "Projeleri keşfet ve en sevdiğin üç projeyi seç.",
    roleTitle: "Ben …",
    studentLabel: "Öğrenci",
    teacherLabel: "Öğretmen",
    catalogTitle: "Projeni bul",
    proposalTitle: "Proje fikri öner",
    wishesTitle: "Proje tercihlerin",
    submitBtn: "Tercihleri gönder →",
    savedTitle: "Tercihlerin kaydedildi!"
  },
  ar: {
    heroTitle: "اكتشف مشروعك الجديد.",
    heroSub: "تصفح المشاريع واختر مشاريعك الثلاثة المفضلة.",
    roleTitle: "أنا …",
    studentLabel: "طالب / طالبة",
    teacherLabel: "معلم / معلمة",
    catalogTitle: "اختر مشروعك",
    proposalTitle: "اقترح فكرة مشروع",
    wishesTitle: "رغباتك في المشاريع",
    submitBtn: "إرسال الاختيارات ←",
    savedTitle: "تم حفظ اختياراتك بنجاح!"
  }
};

function applyLanguage(lang) {
  const dict = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.de;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const setTxt = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
  setTxt(".hero-copy h1", dict.heroTitle);
  setTxt(".hero-copy > p:first-of-type", dict.heroSub);
  setTxt("#roleTitle", dict.roleTitle);
  setTxt('[data-role-choice="student"] strong', dict.studentLabel);
  setTxt('[data-role-choice="teacher"] strong', dict.teacherLabel);
  setTxt(".catalog-heading h2", dict.catalogTitle);
  setTxt("#projectProposalForm h3", dict.proposalTitle);
  setTxt("#registrationForm .panel-heading h2", dict.wishesTitle);
  setTxt("#submitPreferences", dict.submitBtn);
  setTxt("#submissionConfirmation h1", dict.savedTitle);
  localStorage.setItem("gts_lang", lang);
}

const langSelect = document.getElementById("languageSelect");
if (langSelect) {
  const savedLang = localStorage.getItem("gts_lang") || "de";
  langSelect.value = savedLang;
  applyLanguage(savedLang);
  langSelect.addEventListener("change", (e) => applyLanguage(e.target.value));
}
// --- 4. Klare Bestätigung nach Schüler-Wahl & Lehrer-Login ---
const observer = new MutationObserver(() => {
  // 1. Schüler-Bestätigung erzwingen (falls CSS hidden überschreibt)
  if (document.body.classList.contains("submission-complete") && elements.submissionConfirmation) {
    elements.submissionConfirmation.hidden = false;
    elements.submissionConfirmation.style.display = "block";
    elements.submissionConfirmation.scrollIntoView({ behavior: "smooth" });
  }
  // 2. Erfolgs-Meldung nach Lehrer-Login anzeigen
  if (state.isTeacher && elements.teacherStatus) {
    elements.teacherStatus.hidden = false;
    elements.teacherStatus.textContent = "✓ Sie haben sich erfolgreich angemeldet! Alle Schülerwünsche und Projektideen wurden geladen.";
    elements.teacherStatus.style.cssText = "display:block !important; background:#dcfce7 !important; color:#166534 !important; padding:12px 16px; border-radius:8px; font-weight:bold; margin:12px 0;";
  }
});
observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] });

// Auch den Absende-Button beim Klicken direkt optisch bestätigen
elements.registrationForm?.addEventListener("submit", () => {
  const btn = document.getElementById("submitPreferences");
  if (btn && elements.registrationForm.checkValidity()) {
    btn.textContent = "✓ Wünsche werden abgeschickt …";
    btn.style.background = "#16a34a";
    btn.style.color = "#ffffff";
  }
});

// Klick auf "Lehrerbereich" oben in der Leiste sauber öffnen
document.querySelector('a[href="#lehrerbereich"]')?.addEventListener("click", (e) => {
  e.preventDefault();
  if (!state.isTeacher) {
    state.showTeacherLogin = true;
    updateAuthUi();
  }
  elements.teacherPage?.scrollIntoView({ behavior: "smooth" });
});

