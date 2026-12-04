const form = document.querySelector("#task-form");
const list = document.querySelector("#task-list");
const status = document.querySelector("#status");
const summary = document.querySelector("#summary");
const filter = document.querySelector("#filter");
const search = document.querySelector("#search");
const submitButton = document.querySelector("#submit-button");
let tasks = [];
let loadSerial = 0;
const jsonHeaders = { "Content-Type": "application/json" };
const pendingTasks = new Set();
function setStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}
async function apiRequest(path, options = {}) {
  // TODO 1: выполните fetch, проверьте response.ok.
  // Для ответа 204 верните null, иначе прочитайте JSON.
  // При HTTP-ошибке по возможности возьмите сообщение из поля error.
  const response = await fetch(path, options);
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || `Ошибка HTTP ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
}
function renderTasks() {
  // TODO 2: примените фильтр статуса + поиск по названию,
  // затем сформируйте карточки через createElement/textContent.
  // На каждой карточке разместите кнопки data-action=toggle/delete и data-id.
  // Выведите количество всех, активных и выполненных задач.
  const query = search.value.trim().toLowerCase();
  const shown = tasks.filter((task) => {
    const matchesStatus = filter.value === "all" ||
      (filter.value === "done" ? task.done : !task.done);
    return matchesStatus && task.title.toLowerCase().includes(query);
  });
  const done = tasks.filter((task) => task.done).length;
  summary.textContent = `Всего: ${tasks.length} · Активные: ${tasks.length - done} · Выполненные: ${done}`;
  list.replaceChildren();

  if (shown.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Задачи не найдены";
    list.append(empty);
  }

  for (const task of shown) {
    const card = document.createElement("article");
    card.className = "item";
    const title = document.createElement("h3");
    title.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "meta";
    for (const text of [task.category, task.priority, task.done ? "Выполнена" : "Активна"]) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = text;
      meta.append(chip);
    }

    const actions = document.createElement("div");
    actions.className = "item-actions";
    for (const [action, label, style] of [
      ["toggle", task.done ? "Вернуть в активные" : "Выполнить", "secondary"],
      ["delete", "Удалить", "danger"]
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.action = action;
      button.dataset.id = task.id;
      button.className = style;
      button.textContent = label;
      button.disabled = pendingTasks.has(task.id);
      actions.append(button);
    }
    card.append(title, meta, actions);
    list.append(card);
  }
}
async function loadTasks(message = "Список задач загружен") {
  // TODO 3: GET /api/tasks, заполните tasks и вызовите renderTasks().
  const serial = ++loadSerial;
  try {
    const data = await apiRequest("/api/tasks");
    if (serial !== loadSerial) return;
    tasks = data.items;
    renderTasks();
    setStatus(message, "success");
  } catch (error) {
    if (serial === loadSerial) setStatus(error.message, "error");
  }
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  // TODO 4: POST /api/tasks, body=JSON.stringify({title,category,priority}).
  // Блокируйте submitButton, обрабатывайте ошибку, после успеха вызовите loadTasks().
  if (submitButton.disabled) return;
  const title = form.elements.title.value.trim();
  const category = form.elements.category.value;
  const priority = form.elements.priority.value;
  submitButton.disabled = true;
  try {
    await apiRequest("/api/tasks", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ title, category, priority })
    });
    form.reset();
    await loadTasks("Задача создана");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    submitButton.disabled = false;
  }
});
list.addEventListener("click", async (event) => {
  // TODO 5: делегирование: closest('button[data-action]'), data-id.
  // toggle → PATCH /api/tasks/:id с {done: !task.done}.
  // delete → DELETE /api/tasks/:id. После выполнения обновите список.
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  const task = tasks.find((item) => item.id === id);
  if (!task || pendingTasks.has(id)) return;
  const toggle = button.dataset.action === "toggle";
  pendingTasks.add(id);
  for (const action of button.parentElement.querySelectorAll("button")) {
    action.disabled = true;
  }
  try {
    await apiRequest(`/api/tasks/${id}`, toggle ? {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify({ done: !task.done })
    } : { method: "DELETE" });
    await loadTasks(toggle ? "Статус задачи обновлён" : "Задача удалена");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    pendingTasks.delete(id);
    for (const action of list.querySelectorAll(`button[data-id="${id}"]`)) {
      action.disabled = false;
    }
  }
});
filter.addEventListener("change", renderTasks);
search.addEventListener("input", renderTasks);
document.querySelector("#refresh-button").addEventListener("click", () => loadTasks());
// TODO 6: начальная загрузка.
loadTasks();
