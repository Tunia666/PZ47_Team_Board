const form = document.querySelector("#task-form");
const list = document.querySelector("#task-list");
const status = document.querySelector("#status");
const summary = document.querySelector("#summary");
const filter = document.querySelector("#filter");
const search = document.querySelector("#search");
const submitButton = document.querySelector("#submit-button");
let tasks = [];

function setStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(path, options);

  if (!response.ok) {
    let errorMessage = `Ошибка HTTP ${response.status}`;
    try {
      const data = await response.json();
      if (data && data.error) {
        errorMessage = data.error;
      }
    } catch (_) {
      if (response.status === 404) errorMessage = "Задача не найдена";
      if (response.status === 422) errorMessage = "Некорректные данные";
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return null;
  }

  return await response.json();
}

function renderTasks() {
  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.done).length;
  const activeCount = total - doneCount;

  if (summary) {
    summary.textContent = `Всего: ${total} | Активных: ${activeCount} | Выполненных: ${doneCount}`;
  }

  const filterValue = filter.value;
  const searchQuery = search.value.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    const matchesStatus =
      filterValue === "all" ||
      (filterValue === "active" && !task.done) ||
      (filterValue === "done" && task.done);

    const matchesSearch = task.title.toLowerCase().includes(searchQuery);
    return matchesStatus && matchesSearch;
  });

  list.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Задачи не найдены";
    list.appendChild(empty);
    return;
  }

  filtered.forEach((task) => {
    const card = document.createElement("article");
    card.className = `task-card${task.done ? " done is-done" : ""}`;

    const title = document.createElement("h3");
    title.textContent = task.title;

    const meta = document.createElement("p");
    meta.textContent = `Категория: ${task.category} • Приоритет: ${task.priority} • Статус: ${task.done ? "Выполнено" : "Активна"}`;

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.dataset.action = "toggle";
    toggleBtn.dataset.id = String(task.id);
    toggleBtn.textContent = task.done ? "Вернуть" : "Выполнено";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.dataset.action = "delete";
    deleteBtn.dataset.id = String(task.id);
    deleteBtn.textContent = "Удалить";

    actions.append(toggleBtn, deleteBtn);
    card.append(title, meta, actions);
    list.appendChild(card);
  });
}

async function loadTasks() {
  try {
    setStatus("Загрузка задач...", "info");
    const data = await apiRequest("/api/tasks");
    if (!data || !Array.isArray(data.items)) {
      throw new Error("Некорректный формат данных от сервера");
    }
    tasks = data.items;
    renderTasks();
    setStatus("Список задач обновлён", "success");
  } catch (err) {
    setStatus(err.message, "error");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const title = String(formData.get("title") || "").trim();
  const category = String(formData.get("category") || "");
  const priority = String(formData.get("priority") || "Средний");

  if (!title) {
    setStatus("Введите название задачи", "error");
    return;
  }

  submitButton.disabled = true;

  try {
    await apiRequest("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, category, priority }),
    });

    form.reset();
    await loadTasks();
    setStatus("Задача успешно создана", "success");
  } catch (err) {
    setStatus(err.message, "error");
  } finally {
    submitButton.disabled = false;
  }
});

list.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const id = Number(button.dataset.id);
  const task = tasks.find((item) => item.id === id);

  if (!task) {
    setStatus("Задача не найдена", "error");
    return;
  }

  button.disabled = true;

  try {
    if (action === "toggle") {
      await apiRequest(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !task.done }),
      });
      await loadTasks();
      setStatus("Статус задачи изменён", "success");
    } else if (action === "delete") {
      await apiRequest(`/api/tasks/${id}`, {
        method: "DELETE",
      });
      await loadTasks();
      setStatus("Задача удалена", "success");
    }
  } catch (err) {
    setStatus(err.message, "error");
    button.disabled = false;
  }
});

filter.addEventListener("change", renderTasks);
search.addEventListener("input", renderTasks);
document.querySelector("#refresh-button").addEventListener("click", loadTasks);

// TODO 6: начальная загрузка.
loadTasks();
