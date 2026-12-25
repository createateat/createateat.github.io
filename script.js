const SUPABASE_URL = "https://sqjprvmwjnhdvrgnvybs.supabase.co";  // 换成你的 Project URL
const SUPABASE_KEY = "sb_publishable_vKihRq4eJdq18GYzLCgZFQ_OZ2BMZ23";        // 换成你的 Publishable key
const SITE_PASSWORD_HASH = "557ea52ce46dbf0ce61d7239a3316f6727bbb08b1216113b4fae4bcef5cf41de";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const entriesBox = document.getElementById("entries");
const searchInput = document.getElementById("search-input");
const tabs = document.querySelectorAll(".tab");
const empty = document.getElementById("empty");
const sortSelect = document.getElementById("sort-select");
const addButton = document.getElementById("add-button");
const cancelButton = document.getElementById("cancel-button");
const entryForm = document.getElementById("entry-form");
const formHeading = document.getElementById("form-heading");
const formStatus = document.getElementById("form-status");
const formType = document.getElementById("form-type");
const formTitle = document.getElementById("form-title");
const formCreator = document.getElementById("form-creator");
const formDate = document.getElementById("form-date");
const fieldWishRating = document.getElementById("field-wish-rating");
const fieldRating = document.getElementById("field-rating");
const fieldReason = document.getElementById("field-reason");
const fieldSummary = document.getElementById("field-summary");
const fieldNote = document.getElementById("field-note");
const formWishRating = document.getElementById("form-wish-rating");
const formRating = document.getElementById("form-rating");
const formReason = document.getElementById("form-reason");
const formSummary = document.getElementById("form-summary");
const formNote = document.getElementById("form-note");
const formImage = document.getElementById("form-image");
const exportButton = document.getElementById("export-button");
const importButton = document.getElementById("import-button");
const importInput = document.getElementById("import-input");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const loginForm = document.getElementById("login-form");
const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginCancel = document.getElementById("login-cancel");
const loginModal = document.getElementById("login-modal");
const loginClose = document.getElementById("login-close");
const homeView = document.getElementById("home-view");
const listView = document.getElementById("list-view");
const backButton = document.getElementById("back-button");
const listTitle = document.getElementById("list-title");
const todoCount = document.getElementById("todo-count");
const doneCount = document.getElementById("done-count");
const detailModal = document.getElementById("detail-modal");
const detailClose = document.getElementById("detail-close");
const detailContent = document.getElementById("detail-content");
const passwordGate = document.getElementById("password-gate");
const gateForm = document.getElementById("gate-form");
const gateInput = document.getElementById("gate-input");
const gateError = document.getElementById("gate-error");

const typeInfo = {
    book:  { label: "阅读", creatorLabel: "作者" },
    movie: { label: "观影", creatorLabel: "导演" },
    game:  { label: "游玩", creatorLabel: "开发商" }
};

let records = [];
let currentView = "home";
let currentStatus = "todo";
let currentFilter = "all";
let editingId = null;
let isLoggedIn = false;

function makeId() {
    return Date.now() + "-" + Math.floor(Math.random() * 10000);
}

async function hashPassword(text) {
    const data = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hash)).map(function (b) {
        return b.toString(16).padStart(2, "0");
    }).join("");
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

function autoResizeNote() {
    formNote.style.height = "auto";
    formNote.style.height = formNote.scrollHeight + "px";
}

function updateFormFields() {
    const isTodo = formStatus.value === "todo";
    fieldWishRating.hidden = !isTodo;
    fieldReason.hidden = !isTodo;
    fieldRating.hidden = isTodo;
    fieldSummary.hidden = isTodo;
    fieldNote.hidden = isTodo;
}

function cardHtml(item) {
    const info = typeInfo[item.type];
    const isTodo = (item.status || "done") === "todo";

    const ratingValue = isTodo ? item.wish_rating : item.rating;
    const starsHtml = ratingValue ? `<div class="stars">${stars(ratingValue)}</div>` : "";
    const text = isTodo ? (item.reason || "") : (item.summary || "");

    return `
    <article class="card ${item.type}" data-id="${item.id}">
      ${item.image
        ? `<img class="card-image" src="${item.image}" alt="${item.title}" />`
        : `<div class="card-image card-image-placeholder">${info.label}</div>`}
      <div class="card-top">
        <span class="badge">${info.label}</span>
        <span class="date">${item.date || ""}</span>
      </div>
      <h2 class="card-title">${item.title}</h2>
      ${starsHtml}
      <p class="card-summary">${text}</p>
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

function setActiveTab(filter) {
    for (const t of tabs) {
        if (t.dataset.filter === filter) {
            t.classList.add("is-active");
        } else {
            t.classList.remove("is-active");
        }
    }
}

function showHome() {
    currentView = "home";
    homeView.hidden = false;
    listView.hidden = true;
    render();
}

function showList(status) {
    currentStatus = status;
    currentView = "list";
    currentFilter = "all";
    setActiveTab("all");
    formStatus.value = status;
    updateFormFields();
    listTitle.textContent = status === "todo" ? "To Do" : "Done";
    homeView.hidden = true;
    listView.hidden = false;
    render();
}

function render() {
    if (currentView === "home") {
        renderHome();
    } else {
        renderList();
    }
}

function renderHome() {
    let todo = 0;
    let done = 0;
    for (const item of records) {
        if ((item.status || "done") === "todo") {
            todo = todo + 1;
        } else {
            done = done + 1;
        }
    }
    todoCount.textContent = todo;
    doneCount.textContent = done;
}

function renderList() {
    const keyword = searchInput.value.trim().toLowerCase();

    const shown = records.filter(function (item) {
        if ((item.status || "done") !== currentStatus) {
            return false;
        }
        if (currentFilter !== "all" && item.type !== currentFilter) {
            return false;
        }
        const text = (item.title + " " + (item.creator || "") + " " + (item.summary || "") + " " + (item.note || "") + " " + (item.reason || "")).toLowerCase();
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

function openDetail(id) {
    const item = records.find(function (r) {
        return r.id === id;
    });
    if (!item) {
        return;
    }

    const info = typeInfo[item.type];
    const isTodo = (item.status || "done") === "todo";

    let ratingHtml = "";
    let contentHtml = "";
    if (isTodo) {
        if (item.wish_rating) {
            ratingHtml = `<div class="stars">${stars(item.wish_rating)}</div>`;
        }
        contentHtml = `<p class="detail-note">${item.reason || ""}</p>`;
    } else {
        ratingHtml = `<div class="stars">${stars(item.rating)}</div>`;
        contentHtml = `
      ${item.summary ? `<p class="detail-summary">${item.summary}</p>` : ""}
      <p class="detail-note">${item.note || ""}</p>
    `;
    }

    const admin = isLoggedIn
        ? `
      <div class="detail-actions">
        <button class="edit-button" data-id="${item.id}">编辑</button>
        <button class="delete-button" data-id="${item.id}">删除</button>
      </div>`
        : "";

    detailContent.innerHTML = `
    ${item.image ? `<img class="detail-image" src="${item.image}" alt="${item.title}" />` : ""}
    <div class="detail-badges">
      <span class="badge badge-${item.type}">${info.label}</span>
      <span class="badge badge-status">${(item.status || "done") === "todo" ? "To Do" : "Done"}</span>
    </div>
    <h2 class="detail-title">${item.title}</h2>
    ${item.creator ? `<p class="detail-creator">${info.creatorLabel}：${item.creator}</p>` : ""}
    ${item.date ? `<p class="detail-date">日期：${item.date}</p>` : ""}
    ${ratingHtml}
    ${contentHtml}
    ${admin}
  `;

    detailModal.hidden = false;
}

async function uploadImage(file) {
    const nameParts = file.name.split(".");
    const ext = nameParts.length > 1 ? nameParts[nameParts.length - 1] : "jpg";
    const path = makeId() + "." + ext;

    const { error } = await db.storage.from("images").upload(path, file);
    if (error) {
        console.error("图片上传失败", error.message);
        alert("图片上传失败，请重试");
        return "";
    }

    const { data } = db.storage.from("images").getPublicUrl(path);
    return data.publicUrl;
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
    formStatus.value = item.status || "done";
    updateFormFields();
    formType.value = item.type;
    formTitle.value = item.title;
    formCreator.value = item.creator || "";
    formDate.value = item.date || "";
    formWishRating.value = String(item.wish_rating || 5);
    formRating.value = String(item.rating);
    formReason.value = item.reason || "";
    formSummary.value = item.summary || "";
    formNote.value = item.note || "";

    formHeading.textContent = "编辑记录";
    entryForm.hidden = false;
    addButton.textContent = "－ 收起";

    autoResizeNote();
}

function resetForm() {
    editingId = null;
    entryForm.reset();
    formNote.style.height = "";
    formStatus.value = currentStatus;
    updateFormFields();
    entryForm.hidden = true;
    addButton.textContent = "＋ 新增";
    formHeading.textContent = "新增一条记录";
}

function updateAuthUI() {
    addButton.hidden = !isLoggedIn;
    importButton.hidden = !isLoggedIn;
    loginButton.hidden = isLoggedIn;
    logoutButton.hidden = !isLoggedIn;
    loginModal.hidden = true;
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
            render();
            alert("导入成功");
        } catch (error) {
            alert("导入失败：文件不是有效的 JSON");
        }
    };

    reader.readAsText(file);
}

for (const panel of document.querySelectorAll(".status-panel")) {
    panel.addEventListener("click", function () {
        showList(panel.dataset.status);
    });
}

backButton.addEventListener("click", showHome);

for (const tab of tabs) {
    tab.addEventListener("click", function () {
        currentFilter = tab.dataset.filter;
        setActiveTab(currentFilter);
        render();
    });
}

searchInput.addEventListener("input", render);
sortSelect.addEventListener("change", render);
formNote.addEventListener("input", autoResizeNote);
formStatus.addEventListener("change", updateFormFields);

addButton.addEventListener("click", function () {
    if (entryForm.hidden) {
        entryForm.hidden = false;
        addButton.textContent = "－ 收起";
        updateFormFields();
    } else {
        resetForm();
    }
});

cancelButton.addEventListener("click", resetForm);

entryForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const isTodo = formStatus.value === "todo";

    let image = "";
    if (editingId) {
        const existing = records.find(function (r) {
            return r.id === editingId;
        });
        if (existing && existing.image) {
            image = existing.image;
        }
    }

    if (formImage.files.length > 0) {
        image = await uploadImage(formImage.files[0]);
    }

    const data = {
        status: formStatus.value,
        type: formType.value,
        title: formTitle.value.trim(),
        creator: formCreator.value.trim(),
        date: formDate.value,
        image: image,
        rating: isTodo ? null : Number(formRating.value),
        summary: isTodo ? "" : formSummary.value.trim(),
        note: isTodo ? "" : formNote.value.trim(),
        wish_rating: isTodo ? Number(formWishRating.value) : null,
        reason: isTodo ? formReason.value.trim() : ""
    };

    if (editingId) {
        await updateRecord(editingId, data);
    } else {
        await addRecord(data);
    }

    records = await loadRecords();
    render();
    resetForm();
});

entriesBox.addEventListener("click", function (event) {
    const card = event.target.closest(".card");
    if (!card) {
        return;
    }
    openDetail(card.dataset.id);
});

detailClose.addEventListener("click", function () {
    detailModal.hidden = true;
});

detailModal.addEventListener("click", function (event) {
    if (event.target === detailModal) {
        detailModal.hidden = true;
    }
});

detailContent.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) {
        return;
    }
    const id = button.dataset.id;
    if (button.classList.contains("delete-button")) {
        detailModal.hidden = true;
        handleDelete(id);
    } else if (button.classList.contains("edit-button")) {
        detailModal.hidden = true;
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
    loginModal.hidden = false;
});

loginCancel.addEventListener("click", function () {
    loginModal.hidden = true;
});

loginClose.addEventListener("click", function () {
    loginModal.hidden = true;
});

loginModal.addEventListener("click", function (event) {
    if (event.target === loginModal) {
        loginModal.hidden = true;
    }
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

gateForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const inputHash = await hashPassword(gateInput.value);
    if (inputHash === SITE_PASSWORD_HASH) {
        sessionStorage.setItem("site-unlocked", "1");
        passwordGate.hidden = true;
        gateError.hidden = true;
        gateInput.value = "";
        init();
    } else {
        gateError.hidden = false;
    }
});

if (sessionStorage.getItem("site-unlocked") === "1") {
    passwordGate.hidden = true;
    init();
}