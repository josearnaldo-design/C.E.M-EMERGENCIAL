// ==========================================
// CONFIGURAÇÃO DO FIREBASE (COLE AQUI OS DADOS REAIS DO SEU PROJETO)
// ==========================================
const firebaseConfig = {
  apiKey: "COLE_SUA_API_KEY_AQUI",
  authDomain: "SEU-PROJETO.firebaseapp.com",
  databaseURL: "https://SEU-PROJETO-default-rtdb.firebaseio.com",
  projectId: "SEU-PROJETO",
  storageBucket: "SEU-PROJETO.appspot.com",
  messagingSenderId: "SEU_MESSAGING_SENDER_ID",
  appId: "SEU_APP_ID"
};

const isFirebaseConfigured =
  firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.includes("COLE_SUA_API_KEY") &&
  firebaseConfig.databaseURL &&
  !firebaseConfig.databaseURL.includes("SEU-PROJETO");

let db = null;
if (isFirebaseConfigured) {
  firebase.initializeApp(firebaseConfig);
  db = firebase.database();
}

const DEFAULT_PHOTO_URL = "https://i0.wp.com/vandovalrodrigues.com/wp-content/uploads/2024/01/educa.png?ssl=1";
const ERROR_PHOTO_URL = "https://i0.wp.com/vandovalrodrigues.com/wp-content/uploads/2024/01/educa.png?ssl=1";

let currentUser = null;
let whatsappAutoMessage = "Olá! Entramos em contato a respeito da ficha escolar do aluno no C.E.M Emergencial.";
let extraRespCount = 0;

const gradeOrder = ["1º Ano", "2º Ano", "3º Ano"];
const classroomOptionsMap = {
  "1º Ano": ["100", "101", "102", "103"],
  "2º Ano": ["200-ADM", "201-ADM", "200-INT", "201-INT"],
  "3º Ano": ["300-ADM", "301-ADM", "300-INT", "301-INT"]
};

const users = [
  { username: "dev", password: "123", role: "dev", label: "Programador", defaultTab: "dev" },
  { username: "gestor", password: "123", role: "gestao", label: "Gestão Escolar", defaultTab: "gestao" },
  { username: "sec", password: "123", role: "sec", label: "Secretaria", defaultTab: "turmas" }
];

let students = [];

// Ouve alterações no banco de dados do Firebase em tempo real
if (db) {
  db.ref("students").on(
    "value",
    (snapshot) => {
      const data = snapshot.val();
      if (data) {
        students = Object.keys(data).map((key) => ({
          firebaseId: key,
          ...data[key]
        }));
      } else {
        students = [];
      }
      updateStudentsCountBadge();
      renderStudents();
    },
    (error) => {
      console.error("Erro ao ler dados do Firebase:", error);
      alert("Erro de permissão ou conexão ao ler o banco de dados: " + error.message);
    }
  );
}

// ==========================================
// 1. AUTENTICAÇÃO E NÍVEIS DE ACESSO
// ==========================================

function handleLogin(e) {
  e.preventDefault();
  const userIn = document.getElementById("username").value.trim();
  const passIn = document.getElementById("password").value.trim();
  const errorMsg = document.getElementById("loginError");

  const foundUser = users.find((u) => u.username === userIn && u.password === passIn);

  if (foundUser) {
    currentUser = foundUser;
    if (errorMsg) errorMsg.style.display = "none";

    document.getElementById("loginScreen").style.display = "none";
    document.getElementById("mainApp").style.display = "block";

    updateActiveUserBadge();
    applyPermissions();
    switchTab(currentUser.defaultTab);
    renderStudents();
  } else {
    if (errorMsg) errorMsg.style.display = "block";
  }
}

function updateActiveUserBadge() {
  const badge = document.getElementById("activeUserBadge");
  if (!badge) return;
  badge.innerText = currentUser
    ? `${currentUser.label} (${currentUser.username})`
    : "Conectado";
}

function applyPermissions() {
  document.querySelectorAll("nav button").forEach((btn) => {
    if (!btn.onclick || btn.innerText.trim() === "Sair") return;

    if (currentUser && btn.classList.contains(`role-${currentUser.role}`)) {
      btn.style.display = "inline-block";
    } else {
      btn.style.display = "none";
    }
  });
}

function handleLogout() {
  currentUser = null;
  updateActiveUserBadge();
  document.getElementById("mainApp").style.display = "none";
  document.getElementById("loginScreen").style.display = "flex";
  document.getElementById("username").value = "";
  document.getElementById("password").value = "";
  const errorMsg = document.getElementById("loginError");
  if (errorMsg) errorMsg.style.display = "none";
}

// ==========================================
// 2. NAVEGAÇÃO E UTILITÁRIOS
// ==========================================

function escapeHtml(text) {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function updateStudentsCountBadge() {
  const badge = document.getElementById("studentsCountBadge");
  if (!badge) return;
  const total = students.length;
  badge.innerText = `${total} ${total === 1 ? "aluno" : "alunos"}`;
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-content").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll("nav button").forEach((el) => el.classList.remove("active"));

  const activeTab = document.getElementById(tabId);
  const activeBtn = document.getElementById(`btn-${tabId}`);

  if (activeTab) activeTab.classList.add("active");
  if (activeBtn) activeBtn.classList.add("active");
}

function togglePhotoInput() {
  const photoType = document.getElementById("photoType").value;
  const fileGroup = document.getElementById("photoFileGroup");
  const urlGroup = document.getElementById("photoUrlGroup");

  if (photoType === "file") {
    fileGroup.style.display = "block";
    urlGroup.style.display = "none";
  } else {
    fileGroup.style.display = "none";
    urlGroup.style.display = "block";
  }

  previewPhotoSelection();
}

async function previewPhotoSelection() {
  const previewImg = document.getElementById("photoPreviewImg");
  const placeholder = document.getElementById("photoPreviewPlaceholder");
  if (!previewImg || !placeholder) return;

  const photoType = document.getElementById("photoType")?.value;

  if (photoType === "file") {
    const fileInput = document.getElementById("stuPhotoFile");
    if (fileInput && fileInput.files && fileInput.files[0]) {
      const dataUrl = await compressImageFile(fileInput.files[0]);
      previewImg.src = dataUrl;
      previewImg.style.display = "block";
      placeholder.style.display = "none";
      return;
    }
  } else {
    const urlValue = document.getElementById("stuPhotoUrl")?.value.trim();
    if (urlValue) {
      previewImg.src = urlValue;
      previewImg.style.display = "block";
      placeholder.style.display = "none";
      return;
    }
  }

  previewImg.src = "";
  previewImg.style.display = "none";
  placeholder.style.display = "inline";
}

// Redimensiona e comprime fotos do celular antes de salvar no banco
function compressImageFile(file, maxSize = 240, quality = 0.75) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(event.target.result);
      img.src = event.target.result;
    };
    reader.onerror = () => resolve(DEFAULT_PHOTO_URL);
    reader.readAsDataURL(file);
  });
}

function updateClassroomOptions() {
  const gradeSelect = document.getElementById("stuGrade");
  const classroomSelect = document.getElementById("stuClassroom");

  if (!gradeSelect || !classroomSelect) return;

  const selectedGrade = gradeSelect.value;
  classroomSelect.innerHTML = '<option value="">Selecione a Turma...</option>';

  if (selectedGrade && classroomOptionsMap[selectedGrade]) {
    classroomSelect.disabled = false;
    classroomOptionsMap[selectedGrade].forEach((turma) => {
      const option = document.createElement("option");
      option.value = turma;
      option.innerText = turma;
      classroomSelect.appendChild(option);
    });
  } else {
    classroomSelect.disabled = true;
    classroomSelect.innerHTML = '<option value="">Selecione primeiro o Ano...</option>';
  }
}

function addResponsibleField() {
  if (extraRespCount >= 2) return;
  extraRespCount++;

  const container = document.getElementById("extraResponsiblesContainer");
  if (!container) return;

  const blockId = `respExtraBlock_${extraRespCount}`;
  const div = document.createElement("div");
  div.className = "extra-resp";
  div.id = blockId;

  div.innerHTML = `
    <div class="extra-resp-header">
      <h3>Responsável Adicional ${extraRespCount}</h3>
      <button type="button" class="btn btn-danger btn-sm" onclick="removeExtraResponsible('${blockId}')">
        Remover
      </button>
    </div>
    <div class="grid-2">
      <div class="form-group">
        <label>Nome:</label>
        <input type="text" class="respExtraName" required>
      </div>
      <div class="form-group">
        <label>Telefone (DDD):</label>
        <input type="tel" class="respExtraPhone" placeholder="Ex: 98999999999" required>
      </div>
    </div>
  `;

  container.appendChild(div);
  syncAddResponsibleButton();
}

function removeExtraResponsible(blockId) {
  const block = document.getElementById(blockId);
  if (block) {
    block.remove();
    extraRespCount = Math.max(0, extraRespCount - 1);
    syncAddResponsibleButton();
  }
}

function syncAddResponsibleButton() {
  const btnAddResp = document.getElementById("btnAddResp");
  if (!btnAddResp) return;
  const currentBlocks = document.querySelectorAll("#extraResponsiblesContainer .extra-resp").length;
  extraRespCount = currentBlocks;
  btnAddResp.style.display = currentBlocks >= 2 ? "none" : "inline-block";
}

function resetStudentForm() {
  const form = document.getElementById("studentForm");
  if (form) form.reset();

  const extraContainer = document.getElementById("extraResponsiblesContainer");
  if (extraContainer) extraContainer.innerHTML = "";
  extraRespCount = 0;
  syncAddResponsibleButton();

  const classroomSelect = document.getElementById("stuClassroom");
  if (classroomSelect) {
    classroomSelect.disabled = true;
    classroomSelect.innerHTML = '<option value="">Selecione primeiro o Ano...</option>';
  }

  togglePhotoInput();
}

async function getStudentPhotoData() {
  const photoType = document.getElementById("photoType").value;

  if (photoType === "file") {
    const fileInput = document.getElementById("stuPhotoFile");
    if (fileInput && fileInput.files && fileInput.files[0]) {
      return compressImageFile(fileInput.files[0]);
    }
  } else {
    const urlInput = document.getElementById("stuPhotoUrl").value;
    if (urlInput.trim() !== "") {
      return urlInput.trim();
    }
  }

  return DEFAULT_PHOTO_URL;
}

function getWaLink(phone) {
  if (!phone) return "#";
  let cleanPhone = String(phone).replace(/\D/g, "");
  if (!cleanPhone) return "#";
  if (cleanPhone.length >= 10 && cleanPhone.length <= 11) {
    cleanPhone = "55" + cleanPhone;
  }
  const encodedMsg = encodeURIComponent(whatsappAutoMessage);
  return `https://wa.me/${cleanPhone}?text=${encodedMsg}`;
}

// ==========================================
// 3. PERSISTÊNCIA NO FIREBASE (NUVEM)
// ==========================================

async function handleCadastrarAluno(e) {
  e.preventDefault();

  if (!db) {
    alert("Firebase não configurado! Cole o seu firebaseConfig real no topo do arquivo script.js.");
    return;
  }

  const submitBtn = document.getElementById("saveStudentBtn");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "Salvando na nuvem...";
  }

  try {
    const photoData = await getStudentPhotoData();
    const extraNames = document.querySelectorAll(".respExtraName");
    const extraPhones = document.querySelectorAll(".respExtraPhone");

    const extraResponsibles = [];
    extraNames.forEach((input, index) => {
      extraResponsibles.push({
        name: input.value.trim(),
        phone: extraPhones[index] ? extraPhones[index].value.replace(/\D/g, "") : ""
      });
    });

    const newStudent = {
      id: Date.now(),
      name: document.getElementById("stuName").value.trim(),
      photo: photoData,
      grade: document.getElementById("stuGrade").value,
      classroom: document.getElementById("stuClassroom").value,
      address: {
        street: document.getElementById("stuStreet").value.trim(),
        number: document.getElementById("stuNumber").value.trim(),
        neighborhood: document.getElementById("stuNeighborhood").value.trim(),
        city: document.getElementById("stuCity").value.trim(),
        reference: document.getElementById("stuReference").value.trim()
      },
      phone: document.getElementById("stuPhone").value.replace(/\D/g, ""),
      resp1: {
        name: document.getElementById("resp1Name").value.trim(),
        phone: document.getElementById("resp1Phone").value.replace(/\D/g, "")
      },
      extraResponsibles
    };

    await db.ref("students").push(newStudent);
    alert("Aluno cadastrado e salvo na nuvem com sucesso!");
    resetStudentForm();
    switchTab("turmas");
  } catch (error) {
    alert("Erro ao salvar no banco de dados: " + error.message);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "Salvar Cadastro na Nuvem";
    }
  }
}

function deleteStudent(firebaseId) {
  if (!db) {
    alert("Firebase não configurado!");
    return;
  }

  if (!currentUser || currentUser.role === "sec") {
    alert("Secretários não têm permissão para excluir registros.");
    return;
  }

  if (confirm("Tem certeza que deseja excluir este aluno da nuvem?")) {
    db.ref(`students/${firebaseId}`)
      .remove()
      .then(() => {
        alert("Registro excluído com sucesso!");
      })
      .catch((error) => {
        alert("Erro ao excluir: " + error.message);
      });
  }
}

// Funções de Edição
function abrirModalEdicao(firebaseId) {
  const student = students.find((s) => s.firebaseId === firebaseId);
  if (!student) return;

  document.getElementById("editStuId").value = student.firebaseId;
  document.getElementById("editStuName").value = student.name || "";
  document.getElementById("editStuGrade").value = student.grade || "1º Ano";
  updateEditClassroomOptions();
  document.getElementById("editStuClassroom").value = student.classroom || "";

  document.getElementById("editStuStreet").value = student.address?.street || "";
  document.getElementById("editStuNumber").value = student.address?.number || "";
  document.getElementById("editStuNeighborhood").value = student.address?.neighborhood || "";
  document.getElementById("editStuCity").value = student.address?.city || "";
  document.getElementById("editStuPhone").value = student.phone || "";

  document.getElementById("editResp1Name").value = student.resp1?.name || "";
  document.getElementById("editResp1Phone").value = student.resp1?.phone || "";

  document.getElementById("editModal").style.display = "flex";
}

function fecharModalEdicao() {
  document.getElementById("editModal").style.display = "none";
}

function updateEditClassroomOptions() {
  const gradeSelect = document.getElementById("editStuGrade");
  const classroomSelect = document.getElementById("editStuClassroom");
  if (!gradeSelect || !classroomSelect) return;

  const selectedGrade = gradeSelect.value;
  classroomSelect.innerHTML = "";

  if (classroomOptionsMap[selectedGrade]) {
    classroomOptionsMap[selectedGrade].forEach((turma) => {
      const option = document.createElement("option");
      option.value = turma;
      option.innerText = turma;
      classroomSelect.appendChild(option);
    });
  }
}

function handleSalvarEdicao(e) {
  e.preventDefault();
  if (!db) {
    alert("Firebase não configurado!");
    return;
  }

  const firebaseId = document.getElementById("editStuId").value;

  const updatedData = {
    name: document.getElementById("editStuName").value.trim(),
    grade: document.getElementById("editStuGrade").value,
    classroom: document.getElementById("editStuClassroom").value,
    phone: document.getElementById("editStuPhone").value.replace(/\D/g, ""),
    address: {
      street: document.getElementById("editStuStreet").value.trim(),
      number: document.getElementById("editStuNumber").value.trim(),
      neighborhood: document.getElementById("editStuNeighborhood").value.trim(),
      city: document.getElementById("editStuCity").value.trim()
    },
    resp1: {
      name: document.getElementById("editResp1Name").value.trim(),
      phone: document.getElementById("editResp1Phone").value.replace(/\D/g, "")
    }
  };

  db.ref(`students/${firebaseId}`)
    .update(updatedData)
    .then(() => {
      fecharModalEdicao();
      alert("Dados atualizados na nuvem com sucesso!");
    })
    .catch((error) => {
      alert("Erro ao atualizar: " + error.message);
    });
}

// ==========================================
// 4. RENDERIZAÇÃO
// ==========================================

function renderStudents() {
  const list = document.getElementById("studentsList");
  if (!list) return;

  const globalSearchInput = document.getElementById("searchInput");
  const globalQuery = globalSearchInput ? globalSearchInput.value.toLowerCase().trim() : "";

  list.innerHTML = "";

  if (students.length === 0) {
    list.innerHTML = '<p class="empty-state">Nenhum aluno cadastrado no momento.</p>';
    return;
  }

  const groups = {};
  students.forEach((s) => {
    const groupKey =
      s.grade && s.classroom ? `${s.grade} - Turma ${s.classroom}` : "Sem Turma / Não Informado";
    if (!groups[groupKey]) groups[groupKey] = [];
    groups[groupKey].push(s);
  });

  const sortedKeys = Object.keys(groups).sort((a, b) => {
    const gradeA = gradeOrder.findIndex((g) => a.startsWith(g));
    const gradeB = gradeOrder.findIndex((g) => b.startsWith(g));
    if (gradeA !== -1 && gradeB !== -1 && gradeA !== gradeB) {
      return gradeA - gradeB;
    }
    return a.localeCompare(b);
  });

  const visibleKeys = sortedKeys.filter((groupName) => {
    if (!globalQuery) return true;
    if (groupName.toLowerCase().includes(globalQuery)) return true;
    return groups[groupName].some((s) => s.name && s.name.toLowerCase().includes(globalQuery));
  });

  if (visibleKeys.length === 0) {
    list.innerHTML = `<p class="empty-state">Nenhuma turma encontrada para "${escapeHtml(globalQuery)}".</p>`;
    return;
  }

  visibleKeys.forEach((groupName) => {
    const folderId = `folder_${groupName.replace(/[^a-zA-Z0-9]/g, "_")}`;
    const studentsInGroup = groups[groupName];
    const shouldAutoOpen = Boolean(globalQuery);

    const folderContainer = document.createElement("div");
    folderContainer.className = "folder-container";

    const folderHeader = document.createElement("div");
    folderHeader.className = "folder-header";
    folderHeader.innerHTML = `
      <span>📁 Turma: ${escapeHtml(groupName)}</span>
      <div class="folder-meta">
        <span class="folder-count">${studentsInGroup.length} aluno(s)</span>
        <span id="${folderId}_icon" class="folder-arrow">${shouldAutoOpen ? "▲" : "▼"}</span>
      </div>
    `;

    const folderBody = document.createElement("div");
    folderBody.id = `${folderId}_body`;
    folderBody.className = "folder-body";
    folderBody.style.display = shouldAutoOpen ? "block" : "none";

    folderHeader.onclick = () => {
      const isClosed = folderBody.style.display === "none";
      folderBody.style.display = isClosed ? "block" : "none";
      const icon = document.getElementById(`${folderId}_icon`);
      if (icon) icon.innerText = isClosed ? "▲" : "▼";
    };

    const searchContainer = document.createElement("div");
    searchContainer.className = "folder-search-box";

    const internalSearchInput = document.createElement("input");
    internalSearchInput.type = "text";
    internalSearchInput.id = `${folderId}_search`;
    internalSearchInput.className = "folder-search-input";
    internalSearchInput.placeholder = "🔍 Pesquisar aluno nesta turma...";
    searchContainer.appendChild(internalSearchInput);
    folderBody.appendChild(searchContainer);

    const cardsContainer = document.createElement("div");
    folderBody.appendChild(cardsContainer);

    const renderFolderCards = (filterText = "") => {
      cardsContainer.innerHTML = "";
      const queryLower = filterText.toLowerCase().trim();

      const filteredStudentsInGroup = studentsInGroup.filter((s) => {
        if (!queryLower) return true;
        return (
          (s.name && s.name.toLowerCase().includes(queryLower)) ||
          (s.phone && String(s.phone).includes(queryLower))
        );
      });

      if (filteredStudentsInGroup.length === 0) {
        cardsContainer.innerHTML =
          '<p class="empty-state-sm">Nenhum aluno encontrado com esse termo nesta turma.</p>';
        return;
      }

      filteredStudentsInGroup.forEach((s) => {
        let extraHtml = "";
        if (Array.isArray(s.extraResponsibles)) {
          s.extraResponsibles.forEach((r, idx) => {
            if (r && r.name) {
              const safePhone = escapeHtml(r.phone || "");
              extraHtml += `
                <div class="extra-resp-item">
                  <p><strong>Resp. Extra ${idx + 1}:</strong> ${escapeHtml(r.name)}</p>
                  <div class="actions-group">
                    <a href="${escapeHtml(getWaLink(r.phone))}" target="_blank" rel="noopener noreferrer" class="action-link link-wa">WhatsApp</a>
                    <a href="tel:${safePhone}" class="action-link link-call">Ligar (${safePhone || "Sem tel."})</a>
                  </div>
                </div>
              `;
            }
          });
        }

        const addressDisplay =
          s.address && typeof s.address === "object"
            ? `${escapeHtml(s.address.street || "")}, Nº ${escapeHtml(s.address.number || "S/N")} - ${escapeHtml(s.address.neighborhood || "")}, ${escapeHtml(s.address.city || "")}`
            : escapeHtml(s.address || "Não informado");

        const referenceDisplay =
          s.address && typeof s.address === "object" && s.address.reference
            ? `<p><strong>Ponto de Ref.:</strong> ${escapeHtml(s.address.reference)}</p>`
            : "";

        let adminButtonsHtml = '<div class="card-actions-col">';
        adminButtonsHtml += `<button type="button" class="btn btn-info btn-sm" onclick="abrirModalEdicao('${escapeHtml(s.firebaseId)}')">Editar</button>`;

        if (currentUser && currentUser.role !== "sec") {
          adminButtonsHtml += `<button type="button" class="btn btn-danger btn-sm" onclick="deleteStudent('${escapeHtml(s.firebaseId)}')">Excluir</button>`;
        }
        adminButtonsHtml += "</div>";

        const safePhoto = escapeHtml(s.photo || DEFAULT_PHOTO_URL);
        const safeStudentPhone = escapeHtml(s.phone || "");
        const safeResp1Name = escapeHtml(s.resp1?.name || "");
        const safeResp1Phone = escapeHtml(s.resp1?.phone || "");

        const card = document.createElement("div");
        card.className = "student-card";
        card.innerHTML = `
          <img
            src="${safePhoto}"
            class="student-avatar"
            alt="Foto de ${escapeHtml(s.name || "Aluno")}"
            onerror="this.onerror=null;this.src='${ERROR_PHOTO_URL}';"
          >
          <div class="student-info">
            <h3>${escapeHtml(s.name || "Sem nome")}</h3>
            <p><strong>Endereço:</strong> ${addressDisplay}</p>
            ${referenceDisplay}

            ${
              s.phone
                ? `
              <p><strong>Tel. Aluno:</strong> ${safeStudentPhone}</p>
              <div class="actions-group">
                <a href="${escapeHtml(getWaLink(s.phone))}" target="_blank" rel="noopener noreferrer" class="action-link link-wa">WhatsApp Aluno</a>
                <a href="tel:${safeStudentPhone}" class="action-link link-call">Ligar</a>
              </div>
            `
                : ""
            }

            <hr class="card-divider">
            <p><strong>Responsável Direto:</strong> ${safeResp1Name}</p>
            <div class="actions-group">
              <a href="${escapeHtml(getWaLink(s.resp1?.phone))}" target="_blank" rel="noopener noreferrer" class="action-link link-wa">WhatsApp Resp.</a>
              <a href="tel:${safeResp1Phone}" class="action-link link-call">Ligar (${safeResp1Phone || "Sem tel."})</a>
            </div>

            ${extraHtml}
          </div>
          ${adminButtonsHtml}
        `;

        cardsContainer.appendChild(card);
      });
    };

    renderFolderCards();

    internalSearchInput.oninput = (e) => {
      renderFolderCards(e.target.value);
    };

    folderContainer.appendChild(folderHeader);
    folderContainer.appendChild(folderBody);
    list.appendChild(folderContainer);
  });
}

function salvarAtualizacaoCodigo() {
  const editorEl = document.getElementById("code-editor");
  const feedbackEl = document.getElementById("devSaveFeedback");
  const editorContent = editorEl ? editorEl.value : "";

  if (editorContent.trim() !== "") {
    whatsappAutoMessage = editorContent.trim();
    if (feedbackEl) {
      feedbackEl.innerText = "✓ Mensagem do WhatsApp atualizada!";
      feedbackEl.className = "feedback-inline feedback-success";
      setTimeout(() => {
        feedbackEl.innerText = "";
      }, 3000);
    } else {
      alert("Mensagem padrão do WhatsApp atualizada com sucesso!");
    }
  } else {
    if (feedbackEl) {
      feedbackEl.innerText = "Digite uma mensagem antes de aplicar.";
      feedbackEl.className = "feedback-inline feedback-error";
    } else {
      alert("O campo de texto não pode estar vazio.");
    }
  }
}
