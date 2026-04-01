let db;

const request = indexedDB.open("StudyNotesDB", 1);

request.onupgradeneeded = e => {
  db = e.target.result;
  db.createObjectStore("files", { keyPath: "id", autoIncrement: true });
};

request.onsuccess = e => {
  db = e.target.result;
  loadTheme();
  displayFiles();
};

/* Theme */
function toggleTheme() {
  document.body.classList.toggle("dark");
  localStorage.setItem("theme", document.body.classList.contains("dark"));
}

function loadTheme() {
  if (localStorage.getItem("theme") === "true") {
    document.body.classList.add("dark");
  }
}

/* Upload */
function uploadFile() {
  const subject = document.getElementById("subject").value;
  const filename = document.getElementById("filename").value;
  const file = document.getElementById("fileInput").files[0];

  if (!subject || !filename || !file) return alert("Fill all fields");

  const reader = new FileReader();
  reader.onload = () => {
    db.transaction("files", "readwrite")
      .objectStore("files")
      .add({ subject, filename, fileData: reader.result });

    displayFiles();
  };

  reader.readAsDataURL(file);
}

/* Display */
function displayFiles() {
  const container = document.getElementById("folders");
  container.innerHTML = "";

  db.transaction("files").objectStore("files").getAll().onsuccess = e => {
    const data = e.target.result;
    const grouped = {};

    data.forEach(f => {
      if (!grouped[f.subject]) grouped[f.subject] = [];
      grouped[f.subject].push(f);
    });

    for (let subject in grouped) {
      const folder = document.createElement("div");
      folder.className = "folder";

      /* Folder Header with 3-dot */
      const header = document.createElement("div");
      header.style.display = "flex";
      header.style.justifyContent = "space-between";

      header.innerHTML = `
        <h3>📁 ${subject}</h3>
        <span class="menu-btn" onclick="openFolderMenu(event, '${subject}')">⋮</span>
      `;

      folder.appendChild(header);

      /* Files */
      grouped[subject].forEach(file => {
        const div = document.createElement("div");
        div.className = "file";

        div.innerHTML = `
          ${file.filename}
          <span class="menu-btn" onclick="openFileMenu(event, ${file.id})">⋮</span>
        `;

        folder.appendChild(div);
      });

      container.appendChild(folder);
    }
  };
}

/* ---------- MENUS ---------- */

/* File Menu */
function openFileMenu(e, id) {
  e.stopPropagation();

  const menu = document.getElementById("menu");

  menu.innerHTML = `
    <button onclick="viewFile(${id})">View</button>
    <button onclick="downloadFile(${id})">Download</button>
    <button onclick="renameFile(${id})">Rename</button>
    <button onclick="deleteFile(${id})">Delete</button>
  `;

  positionMenu(e);
}

/* Folder Menu */
function openFolderMenu(e, subject) {
  e.stopPropagation();

  const menu = document.getElementById("menu");

  menu.innerHTML = `
    <button onclick="downloadFolder('${subject}')">Download ZIP</button>
    <button onclick="deleteFolder('${subject}')">Delete Folder</button>
  `;

  positionMenu(e);
}

/* Position menu */
function positionMenu(e) {
  const menu = document.getElementById("menu");

  menu.style.top = e.clientY + "px";
  menu.style.left = e.clientX + "px";
  menu.style.display = "block";
}

/* Close menu */
document.addEventListener("click", () => {
  document.getElementById("menu").style.display = "none";
});

/* ---------- ACTIONS ---------- */

function viewFile(id) {
  db.transaction("files").objectStore("files").get(id).onsuccess = e => {
    window.open(e.target.result.fileData);
  };
}

function downloadFile(id) {
  db.transaction("files").objectStore("files").get(id).onsuccess = e => {
    const f = e.target.result;
    const a = document.createElement("a");
    a.href = f.fileData;
    a.download = f.filename;
    a.click();
  };
}

function deleteFile(id) {
  db.transaction("files", "readwrite").objectStore("files").delete(id);
  displayFiles();
}

function renameFile(id) {
  const name = prompt("New name");
  if (!name) return;

  const tx = db.transaction("files", "readwrite");
  const store = tx.objectStore("files");

  store.get(id).onsuccess = e => {
    const f = e.target.result;
    f.filename = name;
    store.put(f);
  };

  tx.oncomplete = displayFiles;
}

/* Delete Folder */
function deleteFolder(subject) {
  const tx = db.transaction("files", "readwrite");
  const store = tx.objectStore("files");

  store.getAll().onsuccess = e => {
    e.target.result.forEach(f => {
      if (f.subject === subject) {
        store.delete(f.id);
      }
    });
  };

  tx.oncomplete = displayFiles;
}

/* Download ZIP */
function downloadFolder(subject) {
  db.transaction("files").objectStore("files").getAll().onsuccess = e => {
    const zip = new JSZip();

    e.target.result.forEach(f => {
      if (f.subject === subject) {
        zip.file(f.filename, f.fileData.split(",")[1], { base64: true });
      }
    });

    zip.generateAsync({ type: "blob" }).then(content => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(content);
      a.download = subject + ".zip";
      a.click();
    });
  };
}