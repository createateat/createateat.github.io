const SUPABASE_URL = "https://sqjprvmwjnhdvrgnvybs.supabase.co";  // 换成你的 Project URL
const SUPABASE_KEY = "sb_publishable_vKihRq4eJdq18GYzLCgZFQ_OZ2BMZ23";        // 换成你的 Publishable key

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
    }
});

const entriesBox = document.getElementById("entries");
const searchInput = document.getElementById("search-input");
const tabs = document.querySelectorAll(".tab");
const empty = document.getElementById("empty");
const sortSelect = document.getElementById("sort-select");
const addButton = document.getElementById("add-button");
const cancelButton = document.getElementById("cancel-button");
const entryForm = document.getElementById("entry-form");
const formHeading = document.getElementById("form-heading");
const formType = document.getElementById("form-type");
const formTitle = document.getElementById("form-title");
const formCreator = document.getElementById("form-creator");
const formDate = document.getElementById("form-date");
const formRating = document.getElementById("form-rating");
const formNote = document.getElementById("form-note");
const exportButton = document.getElementById("export-button");
const importButton = document.getElementById("import-button");
const importInput = document.getElementById("import-input");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const loginForm = document.getElementById("login-form");
const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginCancel = document.getElementById("login-cancel");

const typeInfo = {
    book:  { label: "阅读", creatorLabel: "作者" },
    movie: { label: "观影", creatorLabel: "导演" },
    game:  { label: "游玩", creatorLabel: "开发商" }
};

let records = [];
let currentFilter = "all";
let editingId = null;
let isLoggedIn = false;

function makeId() {
    return Date.now() + "-" + Math.floor(Math.random() * 10000);
}

async function loadRecords() {
    const { data, error } = await db
        .from("records")
        .select("*")
        .order("date", { ascending: false });

    if (error) {
        console.error("加载失败", error.message);
        return [];
    }
    return data;
}

async function init() {
    const { data } = await db.auth.getSession();
    isLoggedIn = !!data.session;

    records = await loadRecords();

    if (records.length === 0 && isLoggedIn) {
        for (const item of defaultRecords) {
            item.id = makeId();
        }
        await db.from("records").insert(defaultRecords);
        records = await loadRecords();
    }

    updateStats();
    updateAuthUI();
}

function stars(rating) {
    let result = "";
    for (let i = 1; i <= 5; i++) {
        if (i <= rating) {
            result = result + "★";
        } else {
            result = result + "☆";
        }
    }
    return result;
}

function adminButtons(item) {
    if (!isLoggedIn) {
        return "";
    }
    return `
    <div class="card-actions">
      <button class="edit-button" data-id="${item.id}">编辑</button>
      <button class="delete-button" data-id="${item.id}">删除</button>
    </div>
  `;
}

function cardHtml(item) {
    const info = typeInfo[item.type];
    return `
    <article class="card ${item.type}">
      <div class="card-top">
        <span class="badge">${info.label}</span>
        <span class="date">${item.date}</span>
      </div>
      <h2 class="card-title">${item.title}</h2>
      <p class="card-creator">${info.creatorLabel}：${item.creator}</p>
      <div class="stars">${stars(item.rating)}</div>
      <p class="card-note">${item.note}</p>
      ${adminButtons(item)}
    </article>
  `;
}

function compare(a, b) {
    const mode = sortSelect.value;
    if (mode === "rating-desc") {
        return b.rating - a.rating;
    }
    if (mode === "date-asc") {
        if (a.date < b.date) return -1;
        if (a.date > b.date) return 1;
        return 0;
    }
    if (a.date > b.date) return -1;
    if (a.date < b.date) return 1;
    return 0;
}

function updateStats() {
    let book = 0;
    let movie = 0;
    let game = 0;
    for (const item of records) {
        if (item.type === "book") {
            book = book + 1;
        } else if (item.type === "movie") {
            movie = movie + 1;
        } else {
            game = game + 1;
        }
    }
    document.getElementById("stat-total").textContent = records.length;
    document.getElementById("stat-book").textContent = book;
    document.getElementById("stat-movie").textContent = movie;
    document.getElementById("stat-game").textContent = game;
}

function render() {
    const keyword = searchInput.value.trim().toLowerCase();

    const shown = records.filter(function (item) {
        if (currentFilter !== "all" && item.type !== currentFilter) {
            return false;
        }
        const text = (item.title + item.creator + item.note).toLowerCase();
        if (keyword && text.indexOf(keyword) === -1) {
            return false;
        }
        return true;
    });

    shown.sort(compare);

    let html = "";
    for (const item of shown) {
        html = html + cardHtml(item);
    }

    entriesBox.innerHTML = html;
    empty.hidden = shown.length > 0;
}

async function addRecord(data) {
    data.id = makeId();
    const { error } = await db.from("records").insert([data]);
    if (error) {
        console.error("新增失败", error.message);
        alert("新增失败，请重试");
    }
}

async function updateRecord(id, data) {
    const { error } = await db.from("records").update(data).eq("id", id);
    if (error) {
        console.error("更新失败", error.message);
        alert("更新失败，请重试");
    }
}

async function removeRecord(id) {
    const { error } = await db.from("records").delete().eq("id", id);
    if (error) {
        console.error("删除失败", error.message);
        alert("删除失败，请重试");
    }
}

async function handleDelete(id) {
    if (!confirm("确定要删除这条记录吗？")) {
        return;
    }
    await removeRecord(id);
    records = await loadRecords();
    updateStats();
    render();
}

function startEdit(id) {
    const item = records.find(function (r) {
        return r.id === id;
    });
    if (!item) {
        return;
    }

    editingId = id;
    formType.value = item.type;
    formTitle.value = item.title;
    formCreator.value = item.creator;
    formDate.value = item.date;
    formRating.value = String(item.rating);
    formNote.value = item.note;

    formHeading.textContent = "编辑记录";
    entryForm.hidden = false;
    addButton.textContent = "－ 收起";
}

function resetForm() {
    editingId = null;
    entryForm.reset();
    entryForm.hidden = true;
    addButton.textContent = "＋ 新增";
    formHeading.textContent = "新增一条记录";
}

function updateAuthUI() {
    addButton.hidden = !isLoggedIn;
    importButton.hidden = !isLoggedIn;
    loginButton.hidden = isLoggedIn;
    logoutButton.hidden = !isLoggedIn;
    loginForm.hidden = true;
    if (!isLoggedIn) {
        resetForm();
    }
    render();
}

function exportRecords() {
    const json = JSON.stringify(records, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "我的记录备份.json";
    link.click();
}

async function importRecords(file) {
    const reader = new FileReader();

    reader.onload = async function () {
        try {
            const data = JSON.parse(reader.result);
            if (!Array.isArray(data)) {
                alert("导入失败：文件内容应该是一个数组");
                return;
            }
            for (const item of data) {
                if (!item.id) {
                    item.id = makeId();
                }
            }
            await db.from("records").insert(data);
            records = await loadRecords();
            updateStats();
            render();
            alert("导入成功");
        } catch (error) {
            alert("导入失败：文件不是有效的 JSON");
        }
    };

    reader.readAsText(file);
}

for (const tab of tabs) {
    tab.addEventListener("click", function () {
        currentFilter = tab.dataset.filter;
        for (const t of tabs) {
            t.classList.remove("is-active");
        }
        tab.classList.add("is-active");
        render();
    });
}

searchInput.addEventListener("input", render);
sortSelect.addEventListener("change", render);

addButton.addEventListener("click", function () {
    if (entryForm.hidden) {
        entryForm.hidden = false;
        addButton.textContent = "－ 收起";
    } else {
        resetForm();
    }
});

cancelButton.addEventListener("click", resetForm);

entryForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const data = {
        type: formType.value,
        title: formTitle.value.trim(),
        creator: formCreator.value.trim(),
        date: formDate.value,
        rating: Number(formRating.value),
        note: formNote.value.trim()
    };

    if (editingId) {
        await updateRecord(editingId, data);
    } else {
        await addRecord(data);
    }

    records = await loadRecords();
    updateStats();
    render();
    resetForm();
});

entriesBox.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) {
        return;
    }
    const id = button.dataset.id;
    if (button.classList.contains("delete-button")) {
        handleDelete(id);
    } else if (button.classList.contains("edit-button")) {
        startEdit(id);
    }
});

exportButton.addEventListener("click", exportRecords);

importButton.addEventListener("click", function () {
    importInput.click();
});

importInput.addEventListener("change", function () {
    if (importInput.files.length > 0) {
        importRecords(importInput.files[0]);
        importInput.value = "";
    }
});

loginButton.addEventListener("click", function () {
    loginForm.hidden = false;
});

loginCancel.addEventListener("click", function () {
    loginForm.hidden = true;
});

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) {
        alert("登录失败：" + error.message);
        return;
    }

    isLoggedIn = !!data.session;
    loginForm.reset();
    updateAuthUI();
});

logoutButton.addEventListener("click", async function () {
    await db.auth.signOut();
    isLoggedIn = false;
    updateAuthUI();
});

init();