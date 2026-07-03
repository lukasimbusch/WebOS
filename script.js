// --- Virtual State Systems ---
let currentUser = "";
let currentBg = 0;
let fileSystem = {}; // Keeps track of folders and files data
let openFolderId = null; // Track which folder window view is currently active
let openFileId = null; // Track which file is loaded into notepad

const wallpapers = [
    'linear-gradient(135deg, #1f1c2c, #928dab)',
    'linear-gradient(135deg, #00c6ff, #0072ff)',
    'linear-gradient(135deg, #f857a6, #ff5858)'
];

// --- 1. LOGIN & USER CONTROLS (Fixed Separation) ---
function loginUser() {
    const nameInput = document.getElementById('username-input').value.trim();
    if (!nameInput) return alert("Please enter a username!");

    currentUser = nameInput;
    
    // Explicitly reset UI and memory states from previous user actions
    openFolderId = null;
    openFileId = null;
    document.getElementById('notepad-textarea').value = "";
    document.getElementById('notepad-title').innerText = "📝 Notepad.exe";
    closeWindow('notepad');
    closeWindow('explorer');

    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('desktop').classList.remove('hidden');
    document.getElementById('taskbar').classList.remove('hidden');
    document.getElementById('user-display').innerText = `👤 ${currentUser}`;

    loadUserData();
}

function logoutUser() {
    currentUser = "";
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('desktop').classList.add('hidden');
    document.getElementById('taskbar').classList.add('hidden');
}

function saveUserData() {
    if (!currentUser) return;
    const userData = {
        fileSystem: fileSystem,
        currentBgIndex: currentBg
    };
    localStorage.setItem(`webos_v3_${currentUser}`, JSON.stringify(userData));
}

function loadUserData() {
    const rawData = localStorage.getItem(`webos_v3_${currentUser}`);
    if (rawData) {
        const data = JSON.parse(rawData);
        fileSystem = data.fileSystem || {};
        currentBg = data.currentBgIndex || 0;
        document.getElementById('desktop').style.background = wallpapers[currentBg];
    } else {
        // Absolute isolated wipe for fresh accounts
        fileSystem = {};
        currentBg = 0;
        document.getElementById('desktop').style.background = wallpapers[0];
    }
    renderDesktopIcons();
}

// --- 2. VIRTUAL FILE ENGINE RENDERING ---
function renderDesktopIcons() {
    const container = document.getElementById('icon-container');
    container.querySelectorAll('.dynamic-item').forEach(el => el.remove());

    Object.keys(fileSystem).forEach(id => {
        const item = fileSystem[id];
        if (item.parent === "root") {
            const element = createIconElement(id, item);
            container.appendChild(element);
        }
    });
}

function renderFolderContent(folderId) {
    const container = document.getElementById('explorer-content');
    container.innerHTML = ""; 
    
    Object.keys(fileSystem).forEach(id => {
        const item = fileSystem[id];
        if (item.parent === folderId) {
            const element = createIconElement(id, item);
            container.appendChild(element);
        }
    });
}

function createIconElement(id, item) {
    const shortcut = document.createElement('div');
    shortcut.classList.add('shortcut', 'dynamic-item');
    shortcut.setAttribute('draggable', 'true');
    shortcut.id = id;

    const iconHtml = item.type === 'folder' ? '📁' : '📄';
    shortcut.innerHTML = `
        <div class="icon">${iconHtml}</div>
        <div class="icon-text" contenteditable="true" spellcheck="false">${item.name}</div>
    `;

    const textLabel = shortcut.querySelector('.icon-text');
    textLabel.addEventListener('blur', () => {
        fileSystem[id].name = textLabel.innerText;
        saveUserData();
    });

    shortcut.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        if (item.type === 'folder') {
            openFolder(id);
        } else if (item.type === 'file') {
            openFile(id);
        }
    });

    addDragListeners(shortcut);
    return shortcut;
}

// --- 3. FILES & FOLDERS ACTIONS ---
function createNewFolder() {
    const id = "folder_" + Date.now();
    fileSystem[id] = {
        name: "New Folder",
        type: "folder",
        parent: "root"
    };
    saveUserData();
    renderDesktopIcons();
}

function createNewFileInCurrentFolder() {
    if (!openFolderId) return;
    const id = "file_" + Date.now();
    fileSystem[id] = {
        name: "document.txt",
        type: "file",
        parent: openFolderId,
        content: ""
    };
    saveUserData();
    renderFolderContent(openFolderId);
}

function openFolder(id) {
    openFolderId = id;
    document.getElementById('explorer-title').innerText = `📁 Explorer - ${fileSystem[id].name}`;
    renderFolderContent(id);
    openWindow('explorer');
}

function openFile(id) {
    openFileId = id;
    document.getElementById('notepad-title').innerText = `📝 Notepad - ${fileSystem[id].name}`;
    document.getElementById('notepad-textarea').value = fileSystem[id].content || "";
    openWindow('notepad');
}

function handleTextareaInput() {
    if (openFileId && fileSystem[openFileId]) {
        fileSystem[openFileId].content = document.getElementById('notepad-textarea').value;
        saveUserData();
    }
}

// --- 4. WINDOW UI DRAGGING & INTERACTIONS ---
function openWindow(id) { document.getElementById(id).style.display = 'flex'; }
function closeWindow(id) { 
    document.getElementById(id).style.display = 'none'; 
    if (id === 'explorer') openFolderId = null;
    if (id === 'notepad') openFileId = null;
}

// Standalone original app runner click setup
document.getElementById('shortcut-notepad').addEventListener('dblclick', () => {
    openFileId = null; 
    document.getElementById('notepad-title').innerText = "📝 Notepad.exe";
    document.getElementById('notepad-textarea').value = "";
    openWindow('notepad');
});

let draggedElement = null;
function addDragListeners(element) {
    element.addEventListener('dragstart', (e) => {
        draggedElement = element;
        setTimeout(() => element.style.opacity = '0.4', 0);
    });
    element.addEventListener('dragend', () => {
        if(draggedElement) draggedElement.style.opacity = '1';
        draggedElement = null;
    });
}
document.querySelectorAll('.shortcut').forEach(addDragListeners);

setupWindowDragging(document.getElementById("notepad"));
setupWindowDragging(document.getElementById("explorer"));

function setupWindowDragging(elmnt) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    const header = document.getElementById(elmnt.id + "-header");
    if (header) header.onmousedown = dragMouseDown;

    function dragMouseDown(e) {
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }

    function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
        elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
    }

    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
    }
}

// --- 5. SYSTEM UTILS ---
function updateClock() {
    document.getElementById('clock').innerText = new Date().toLocaleTimeString();
}
setInterval(updateClock, 1000);
updateClock();

function toggleTheme() {
    currentBg = (currentBg + 1) % wallpapers.length;
    document.getElementById('desktop').style.background = wallpapers[currentBg];
    saveUserData();
}