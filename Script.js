
"use strict";

// =====================================
// FOCUSFLOW - ORGANIZADOR DE TAREAS
// =====================================

const STORAGE_KEY = "focusflow_items_v1";

const $ = (id) => document.getElementById(id);

let items = loadItems();
let currentView = "all";
let currentKind = "all";
let toastTimer = null;

// =====================================
// FECHAS
// =====================================

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function updateDates() {
  const now = new Date();

  const date = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(now);

  $("todayDate").textContent = date;
  $("welcomeDate").textContent = date.toUpperCase();
}

// =====================================
// ALMACENAMIENTO
// =====================================

function loadItems() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(item =>
        item &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        ["task", "habit"].includes(item.kind)
      )
      .map(item => ({
        id: item.id,
        title: item.title,
        description: typeof item.description === "string"
          ? item.description : "",
        category: [
          "Estudio", "Trabajo", "Salud", "Personal"
        ].includes(item.category) ? item.category : "Personal",
        kind: item.kind,
        completed: item.kind === "task"
          ? Boolean(item.completed) : false,
        completedDates: Array.isArray(item.completedDates)
          ? [...new Set(item.completedDates.filter(
              date => /^\d{4}-\d{2}-\d{2}$/.test(date)
            ))].sort()
          : [],
        favorite: Boolean(item.favorite),
        createdAt: typeof item.createdAt === "string"
          ? item.createdAt : new Date().toISOString()
      }));
  } catch (error) {
    console.error("Error al cargar los datos:", error);
    return [];
  }
}

function saveItems() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(items)
    );

    return true;
  } catch (error) {
    console.error("Error al guardar:", error);
    showToast("No se pudieron guardar los datos.");
    return false;
  }
}

function generateId() {
  if (window.crypto &&
      typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return "ff-" + Date.now() + "-" +
    Math.random().toString(16).slice(2);
}

// =====================================
// SEGURIDAD DE TEXTO
// =====================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// =====================================
// MENSAJES
// =====================================

function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// =====================================
// HÁBITOS Y RACHAS
// =====================================

function isHabitDoneToday(item) {
  return item.completedDates.includes(dateKey());
}

function getStreak(item) {
  const dates = new Set(item.completedDates);
  const cursor = new Date();

  let key = dateKey(cursor);

  // Si hoy todavía no se registró,
  // comprobar desde ayer.
  if (!dates.has(key)) {
    cursor.setDate(cursor.getDate() - 1);
    key = dateKey(cursor);

    if (!dates.has(key)) return 0;
  }

  let streak = 0;

  while (dates.has(key)) {
    streak++;

    cursor.setDate(cursor.getDate() - 1);
    key = dateKey(cursor);
  }

  return streak;
}

// =====================================
// ESTADÍSTICAS
// =====================================

function updateStats() {
  const tasks = items.filter(item =>
    item.kind === "task"
  );

  const habits = items.filter(item =>
    item.kind === "habit"
  );

  const pending = tasks.filter(item =>
    !item.completed
  ).length;

  const completed = tasks.filter(item =>
    item.completed
  ).length;

  const habitsDone = habits.filter(item =>
    isHabitDoneToday(item)
  ).length;

  const total = tasks.length + habits.length;
  const done = completed + habitsDone;

  const percent = total
    ? Math.round((done / total) * 100)
    : 0;

  $("pendingCount").textContent = pending;
  $("completedCount").textContent = completed;
  $("habitsDone").textContent = habitsDone;
  $("habitsTotal").textContent = " / " + habits.length;
  $("progressPercent").textContent = percent + "%";
  $("progressBar").style.width = percent + "%";
}

// =====================================
// FILTROS
// =====================================

function getVisibleItems() {
  const search = $("searchInput").value
    .trim().toLocaleLowerCase("es");

  const status = $("statusFilter").value;
  const category = $("categoryFilter").value;

  return items.filter(item => {

    if (currentView === "tasks" &&
        item.kind !== "task") return false;

    if (currentView === "habits" &&
        item.kind !== "habit") return false;

    if (currentView === "favorites" &&
        !item.favorite) return false;

    if (currentKind !== "all" &&
        item.kind !== currentKind) return false;

    if (category !== "all" &&
        item.category !== category) return false;

    if (search &&
        !item.title.toLocaleLowerCase("es").includes(search)) {
      return false;
    }

    const done = item.kind === "task"
      ? item.completed
      : isHabitDoneToday(item);

    if (status === "pending" && done) return false;
    if (status === "completed" && !done) return false;

    return true;

  }).sort((a, b) => {

    const aDone = a.kind === "task"
      ? a.completed : isHabitDoneToday(a);

    const bDone = b.kind === "task"
      ? b.completed : isHabitDoneToday(b);

    if (aDone !== bDone) {
      return Number(aDone) - Number(bDone);
    }

    if (a.favorite !== b.favorite) {
      return Number(b.favorite) - Number(a.favorite);
    }

    return new Date(b.createdAt) - new Date(a.createdAt);
  });
}

// =====================================
// MOSTRAR ACTIVIDADES
// =====================================

function renderItems() {
  const list = $("itemList");
  const visible = getVisibleItems();

  if (visible.length === 0) {

    const hasItems = items.length > 0;

    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✦</div>
        <h3>${hasItems
          ? "No encontramos resultados"
          : "Todavía no hay elementos"}</h3>
        <p>${hasItems
          ? "Probá cambiar los filtros o la búsqueda."
          : "Agregá una tarea o hábito para empezar."}</p>
      </div>
    `;

  } else {

    list.innerHTML = visible.map(item => {

      const done = item.kind === "task"
        ? item.completed
        : isHabitDoneToday(item);

      const streak = item.kind === "habit"
        ? getStreak(item) : 0;

      const description = item.description
        ? `<p class="item-description">
             ${escapeHTML(item.description)}
           </p>`
        : "";

      const type = item.kind === "task"
        ? "Tarea" : "Hábito diario";

      const streakHTML = item.kind === "habit"
        ? `<span class="streak-tag">
             🔥 ${streak} ${streak === 1 ? "día" : "días"}
           </span>`
        : "";

      return `
        <article class="item-row ${done ? "is-complete" : ""}">

          <button
            class="complete-button ${done ? "done" : ""}"
            data-action="complete"
            data-id="${escapeHTML(item.id)}"
            aria-label="${done ? "Desmarcar" : "Completar"}">
            ${done ? "✓" : ""}
          </button>

          <div class="item-main">

            <div class="item-title">
              ${escapeHTML(item.title)}
              ${item.favorite
                ? '<span class="favorite-star"> ★</span>'
                : ""}
            </div>

            ${description}

            <div class="item-meta">
              <span class="category-tag">
                ${escapeHTML(item.category)}
              </span>

              <span class="type-tag">${type}</span>

              ${streakHTML}
            </div>
          </div>

          <div class="item-actions">

            <button
              class="icon-button"
              data-action="favorite"
              data-id="${escapeHTML(item.id)}"
              aria-label="Favorito">
              ${item.favorite ? "★" : "☆"}
            </button>

            <button
              class="icon-button"
              data-action="edit"
              data-id="${escapeHTML(item.id)}"
              aria-label="Editar">✎</button>

            <button
              class="icon-button"
              data-action="delete"
              data-id="${escapeHTML(item.id)}"
              aria-label="Eliminar">⌫</button>

          </div>
        </article>
      `;

    }).join("");
  }

  $("resultCount").textContent =
    visible.length + (
      visible.length === 1
        ? " elemento"
        : " elementos"
    );
}

// =====================================
// ACTUALIZAR PANTALLA
// =====================================

function render() {
  updateStats();
  renderItems();
}

// =====================================
// NAVEGACIÓN
// =====================================

function setView(view) {
  currentView = view;
  currentKind = "all";

  document.querySelectorAll(".nav-link")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.view === view
      );
    });

  document.querySelectorAll(".tab")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.kind === "all"
      );
    });

  const sections = {
    all: ["RESUMEN", "Tus actividades",
      "Todo lo que querés lograr, en un solo lugar."],
    tasks: ["TAREAS", "Mis tareas",
      "Organizá tus pendientes y marcá tus avances."],
    habits: ["HÁBITOS", "Mis hábitos",
      "Construí constancia con pequeños pasos diarios."],
    favorites: ["FAVORITOS", "Tus favoritos",
      "Tus actividades más importantes."]
  };

  const section = sections[view] || sections.all;

  $("sectionName").textContent = section[0];
  $("listTitle").textContent = section[1];
  $("listDescription").textContent = section[2];

  $("searchInput").value = "";
  $("statusFilter").value = "all";
  $("categoryFilter").value = "all";

  $("sidebar").classList.remove("open");

  renderItems();
}

// =====================================
// ABRIR Y CERRAR FORMULARIO
// =====================================

function openModal(item = null) {
  $("itemForm").reset();

  $("formError").textContent = "";
  $("itemId").value = item ? item.id : "";
  $("modalTitle").textContent = item
    ? "Editar elemento"
    : "Nuevo elemento";

  $("title").value = item ? item.title : "";
  $("description").value = item
    ? item.description : "";

  $("kind").value = item ? item.kind : "task";

  $("category").value = item
    ? item.category : "Estudio";

  $("favorite").checked = item
    ? item.favorite : false;

  $("modal").hidden = false;
  document.body.style.overflow = "hidden";

  setTimeout(() => $("title").focus(), 50);
}

function closeModal() {
  $("modal").hidden = true;
  document.body.style.overflow = "";
  $("formError").textContent = "";
}

// =====================================
// CREAR Y EDITAR
// =====================================

function handleForm(event) {
  event.preventDefault();

  const title = $("title").value.trim();

  if (!title) {
    $("formError").textContent =
      "El título es obligatorio.";

    $("title").focus();
    return;
  }

  const id = $("itemId").value;

  const existing = id
    ? items.find(item => item.id === id)
    : null;

  const kind = $("kind").value;

  const newItem = {
    id: existing ? existing.id : generateId(),
    title: title,
    description: $("description").value.trim(),
    category: $("category").value,
    kind: kind,

    completed:
      kind === "task" &&
      existing &&
      existing.kind === "task"
        ? existing.completed
        : false,

    completedDates:
      kind === "habit" &&
      existing &&
      existing.kind === "habit"
        ? existing.completedDates
        : [],

    favorite: $("favorite").checked,

    createdAt: existing
      ? existing.createdAt
      : new Date().toISOString()
  };

  if (existing) {
    items = items.map(item =>
      item.id === id ? newItem : item
    );

    showToast("Elemento actualizado.");
  } else {
    items.unshift(newItem);
    showToast("Elemento creado correctamente.");
  }

  saveItems();
  closeModal();
  render();
}

// =====================================
// COMPLETAR, EDITAR Y ELIMINAR
// =====================================

function handleListClick(event) {
  const button = event.target.closest(
    "button[data-action]"
  );

  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  const item = items.find(entry => entry.id === id);

  if (!item) return;

  if (action === "complete") {

    if (item.kind === "task") {

      item.completed = !item.completed;

      showToast(item.completed
        ? "¡Tarea completada!"
        : "Tarea marcada como pendiente.");

    } else {

      const today = dateKey();
      const dates = new Set(item.completedDates);

      if (dates.has(today)) {
        dates.delete(today);
        showToast("Hábito desmarcado.");
      } else {
        dates.add(today);
        showToast("¡Hábito registrado por hoy!");
      }

      item.completedDates = [...dates].sort();
    }

  } else if (action === "favorite") {

    item.favorite = !item.favorite;

    showToast(item.favorite
      ? "Agregado a favoritos."
      : "Quitado de favoritos.");

  } else if (action === "edit") {

    openModal(item);
    return;

  } else if (action === "delete") {

    const confirmDelete = confirm(
      `¿Querés eliminar "${item.title}"?`
    );

    if (!confirmDelete) return;

    items = items.filter(entry =>
      entry.id !== id
    );

    showToast("Elemento eliminado.");
  }

  saveItems();
  render();
}

// =====================================
// EVENTOS
// =====================================

document.querySelectorAll(".nav-link")
  .forEach(button => {
    button.addEventListener("click", () => {
      setView(button.dataset.view);
    });
  });

document.querySelectorAll(".tab")
  .forEach(button => {
    button.addEventListener("click", () => {
      currentKind = button.dataset.kind;

      document.querySelectorAll(".tab")
        .forEach(tab => {
          tab.classList.toggle("active", tab === button);
        });

      renderItems();
    });
  });

$("addButton").addEventListener("click", () => {
  openModal();
});

$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);

$("modal").addEventListener("click", event => {
  if (event.target === $("modal")) {
    closeModal();
  }
});

$("itemForm").addEventListener("submit", handleForm);

$("itemList").addEventListener("click", handleListClick);

$("searchInput").addEventListener("input", renderItems);

$("statusFilter").addEventListener("change", renderItems);

$("categoryFilter").addEventListener("change", renderItems);

$("menuToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("modal").hidden) {
    closeModal();
  }
});

// =====================================
// INICIAR APLICACIÓN
// =====================================

updateDates();
render();
