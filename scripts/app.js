import { calculateNextDate } from './recurrence.js';

const STORAGE_KEY = 'todo-list.tasks';

// Storage can be unavailable (private mode, or the page shown inside another
// site), so the list falls back to living in memory for the visit.
function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Keep working from memory.
  }
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function recurrenceLabel(recurrence) {
  switch (recurrence.type) {
    case 'daily':
      return 'Repeats daily';
    case 'weekly':
      return 'Repeats weekly';
    case 'custom':
      return `Repeats every ${recurrence.interval} days`;
    default:
      return '';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('task-form');
  const recurrenceSelect = document.getElementById('recurrence');
  const customIntervalInput = document.getElementById('custom-interval');
  const list = document.getElementById('task-list');
  const emptyMessage = document.getElementById('task-empty');
  const count = document.getElementById('task-count');
  const clearCompleted = document.getElementById('clear-completed');
  const filterButtons = document.querySelectorAll('.filter');

  let tasks = loadTasks();
  let filter = 'all';

  function commit() {
    saveTasks(tasks);
    render();
  }

  function taskElement(task) {
    const item = document.createElement('li');
    item.className = task.completed ? 'task is-completed' : 'task';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `task-${task.id}`;
    checkbox.checked = task.completed;
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const body = document.createElement('div');
    body.className = 'task-body';

    const title = document.createElement('label');
    title.className = 'task-title';
    title.htmlFor = checkbox.id;
    title.textContent = task.title;
    body.append(title);

    if (task.description) {
      const description = document.createElement('p');
      description.className = 'task-description';
      description.textContent = task.description;
      body.append(description);
    }

    const details = [];
    if (task.dueDate) details.push(`Due ${task.dueDate}`);
    const repeats = recurrenceLabel(task.recurrence);
    if (repeats) details.push(repeats);
    if (details.length || task.tags.length) {
      const meta = document.createElement('p');
      meta.className = 'task-meta';
      if (details.length) {
        const text = document.createElement('span');
        text.textContent = details.join(' · ');
        meta.append(text);
      }
      for (const tag of task.tags) {
        const chip = document.createElement('span');
        chip.className = 'task-tag';
        chip.textContent = tag;
        meta.append(chip);
      }
      body.append(meta);
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'task-delete';
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${task.title}`);
    remove.addEventListener('click', () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      commit();
    });

    item.append(checkbox, body, remove);
    return item;
  }

  function render() {
    const visible = tasks.filter((task) => {
      if (filter === 'active') return !task.completed;
      if (filter === 'completed') return task.completed;
      return true;
    });

    list.replaceChildren(...visible.map(taskElement));

    if (visible.length) {
      emptyMessage.hidden = true;
    } else {
      emptyMessage.hidden = false;
      emptyMessage.textContent = tasks.length
        ? `No ${filter} tasks.`
        : 'No tasks yet. Add one above.';
    }

    const left = tasks.filter((task) => !task.completed).length;
    count.textContent = `${left} ${left === 1 ? 'task' : 'tasks'} left`;
    clearCompleted.hidden = !tasks.some((task) => task.completed);

    for (const button of filterButtons) {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;

    // Finishing a repeating task queues its next occurrence, once.
    if (task.completed && !task.repeated && task.recurrence.type !== 'none' && task.dueDate) {
      task.repeated = true;
      tasks.push({
        ...task,
        id: newId(),
        completed: false,
        repeated: false,
        dueDate: calculateNextDate(task.dueDate, task.recurrence.type, task.recurrence.interval),
      });
    }
    commit();
  }

  recurrenceSelect.addEventListener('change', () => {
    const custom = recurrenceSelect.value === 'custom';
    customIntervalInput.style.display = custom ? 'block' : 'none';
    customIntervalInput.required = custom;
  });

  for (const button of filterButtons) {
    button.addEventListener('click', () => {
      filter = button.dataset.filter;
      render();
    });
  }

  clearCompleted.addEventListener('click', () => {
    tasks = tasks.filter((task) => !task.completed);
    commit();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const title = document.getElementById('title').value.trim();
    if (!title) return;

    tasks.push({
      id: newId(),
      title,
      description: document.getElementById('description').value.trim(),
      dueDate: document.getElementById('due-date').value,
      tags: document.getElementById('tags').value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      recurrence: {
        type: recurrenceSelect.value,
        interval: customIntervalInput.value || null,
      },
      completed: false,
      repeated: false,
    });

    form.reset();
    customIntervalInput.style.display = 'none';
    customIntervalInput.required = false;
    commit();
  });

  render();
});
